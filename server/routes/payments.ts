import { Router } from 'express';
import { db } from '../db/database.ts';
import { recordAudit, requireAuth, requirePermission, type AuthenticatedRequest } from '../middleware/auth.ts';
import {
  buildBalancedJournalLines,
  getSettlementAccountCode,
  roundMoney,
} from '../utils/accounting.ts';
import { CreatePaymentSchema } from '../utils/validation.ts';

const router = Router();

router.get('/', requireAuth, requirePermission('payments.manage'), async (_req, res, next) => {
  try {
    const [payments, invoices, purchases] = await Promise.all([
      db.listPayments(),
      db.listInvoices(),
      db.listPurchases(),
    ]);

    const dueInvoices = invoices.filter((i) => i.balanceDue > 0);
    const duePurchases = purchases.filter((p) => p.balanceDue > 0);
    res.json({ payments, dueInvoices, duePurchases });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAuth, requirePermission('payments.manage'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = CreatePaymentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid payment payload.' });
      return;
    }

    const input = parsed.data;
    const accounts = await db.listAccounts();
    const amount = roundMoney(input.amount);
    const paymentDate = input.paymentDate ? new Date(input.paymentDate).toISOString() : new Date().toISOString();
    const actor = req.user?.name || 'Accountant';

    const result = await db.runTransaction(async () => {
      let referenceNumber: string | undefined;
      const receiptNumber = db.nextReceiptNumber(input.direction);

      if (input.referenceType === 'invoice' && input.referenceId) {
        const inv = await db.findInvoiceById(input.referenceId);
        if (!inv) {
          const err: any = new Error('Referenced invoice not found.');
          err.status = 404;
          throw err;
        }
        if (amount > roundMoney(inv.balanceDue + 0.01)) {
          const err: any = new Error(`Payment amount exceeds invoice balance due (${inv.balanceDue}).`);
          err.status = 400;
          throw err;
        }
        referenceNumber = inv.invoiceNumber;
        const nextPaid = roundMoney(inv.paidAmount + amount);
        const nextDue = roundMoney(Math.max(0, inv.grandTotal - nextPaid));
        await db.updateInvoice(inv.id, {
          paidAmount: nextPaid,
          balanceDue: nextDue,
          paymentStatus: nextDue === 0 ? 'paid' : 'partial',
        });
      }

      if (input.referenceType === 'purchase' && input.referenceId) {
        const pur = await db.findPurchaseById(input.referenceId);
        if (!pur) {
          const err: any = new Error('Referenced purchase not found.');
          err.status = 404;
          throw err;
        }
        if (amount > roundMoney(pur.balanceDue + 0.01)) {
          const err: any = new Error(`Payment amount exceeds purchase balance due (${pur.balanceDue}).`);
          err.status = 400;
          throw err;
        }
        referenceNumber = pur.purchaseNumber;
        const nextPaid = roundMoney(pur.paidAmount + amount);
        const nextDue = roundMoney(Math.max(0, pur.totalAmount - nextPaid));
        await db.updatePurchase(pur.id, {
          paidAmount: nextPaid,
          balanceDue: nextDue,
          paymentStatus: nextDue === 0 ? 'paid' : 'partial',
        });
      }

      const cashBankCode = getSettlementAccountCode(input.method === 'Advance' ? 'Bank' : input.method);
      let rawLines: Array<{ accountCode: string; debit?: number; credit?: number; memo?: string }>;

      if (input.direction === 'receipt') {
        if (input.referenceType === 'advance') {
          rawLines = [
            { accountCode: cashBankCode, debit: amount, memo: `Advance received via ${input.method}` },
            { accountCode: '2100', credit: amount, memo: `Customer advance — ${input.partyName}` },
          ];
        } else {
          rawLines = [
            {
              accountCode: input.method === 'Advance' ? '2100' : cashBankCode,
              debit: amount,
              memo: `${input.method} receipt`,
            },
            {
              accountCode: input.partyType === 'customer' ? '1100' : '4009',
              credit: amount,
              memo: `Settlement from ${input.partyName}`,
            },
          ];
        }
      } else {
        rawLines = [
          {
            accountCode: input.partyType === 'supplier' ? '2001' : '5109',
            debit: amount,
            memo: `Payment to ${input.partyName}`,
          },
          { accountCode: cashBankCode, credit: amount, memo: `${input.method} payout` },
        ];
      }

      const balanced = buildBalancedJournalLines(rawLines, accounts);
      const journal = await db.createJournalEntry({
        entryNumber: db.nextJournalNumber(),
        date: paymentDate,
        narration: `${input.direction === 'receipt' ? 'Receipt' : 'Payment'} ${receiptNumber} — ${input.partyName}${referenceNumber ? ` (${referenceNumber})` : ''}`,
        referenceType: 'payment',
        referenceNumber: receiptNumber,
        lines: balanced.lines,
        totalDebit: balanced.totalDebit,
        totalCredit: balanced.totalCredit,
        createdBy: actor,
      });

      const payment = await db.createPayment({
        receiptNumber,
        paymentDate,
        direction: input.direction,
        partyType: input.partyType,
        partyId: input.partyId || undefined,
        partyName: input.partyName,
        referenceType: input.referenceType,
        referenceId: input.referenceId || undefined,
        referenceNumber,
        method: input.method,
        amount,
        transactionRef: input.transactionRef || undefined,
        notes: input.notes || undefined,
        journalEntryId: journal.id,
        recordedBy: actor,
      });

      return { payment, journal };
    });

    await recordAudit(
      req,
      'payment.recorded',
      'Payment',
      `Recorded ${result.payment.direction} ${result.payment.receiptNumber} (${result.payment.amount}) for ${result.payment.partyName}`,
      result.payment.id
    );
    res.status(201).json({ payment: result.payment, journalEntry: result.journal });
  } catch (err) {
    next(err);
  }
});

export default router;
