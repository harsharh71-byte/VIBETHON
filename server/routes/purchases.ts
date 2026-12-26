import { Router } from 'express';
import { db } from '../db/database.ts';
import { recordAudit, requireAuth, requirePermission, type AuthenticatedRequest } from '../middleware/auth.ts';
import {
  buildBalancedJournalLines,
  getSettlementAccountCode,
  roundMoney,
} from '../utils/accounting.ts';
import { CreatePurchaseSchema } from '../utils/validation.ts';

const router = Router();

router.get('/', requireAuth, requirePermission('purchases.manage'), async (_req, res, next) => {
  try {
    const purchases = await db.listPurchases();
    res.json({ purchases });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAuth, requirePermission('purchases.manage'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = CreatePurchaseSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid purchase payload.' });
      return;
    }

    const input = parsed.data;
    const supplier = await db.findSupplierById(input.supplierId);
    if (!supplier) {
      res.status(404).json({ error: 'Selected supplier was not found.' });
      return;
    }

    const [settings, accounts] = await Promise.all([db.getSettings(), db.listAccounts()]);
    const gstRate = input.gstRate ?? settings.taxPercentage;
    const taxableAmount = roundMoney(input.weightGrams * input.ratePerGram);
    const cgstAmount = input.supplyType === 'intra_state' ? roundMoney(taxableAmount * (gstRate / 200)) : 0;
    const sgstAmount = input.supplyType === 'intra_state' ? roundMoney(taxableAmount * (gstRate / 200)) : 0;
    const igstAmount = input.supplyType === 'inter_state' ? roundMoney(taxableAmount * (gstRate / 100)) : 0;
    const gstTotal = roundMoney(cgstAmount + sgstAmount + igstAmount);
    const totalAmount = roundMoney(taxableAmount + gstTotal);
    const paidAmount = roundMoney(Math.min(totalAmount, Math.max(0, input.paidAmount ?? 0)));
    const balanceDue = roundMoney(Math.max(0, totalAmount - paidAmount));
    const paymentStatus = balanceDue === 0 ? 'paid' : paidAmount > 0 ? 'partial' : 'unpaid';

    const result = await db.runTransaction(async () => {
      const purchaseNumber = db.nextPurchaseNumber();
      const purchaseDate = input.purchaseDate ? new Date(input.purchaseDate).toISOString() : new Date().toISOString();
      const actor = req.user?.name || 'Manager';

      const rawLines: Array<{ accountCode: string; debit?: number; credit?: number; memo?: string }> = [
        { accountCode: '1200', debit: taxableAmount, memo: `Purchase ${purchaseNumber}` },
      ];
      if (cgstAmount > 0) rawLines.push({ accountCode: '1301', debit: cgstAmount, memo: 'Input CGST' });
      if (sgstAmount > 0) rawLines.push({ accountCode: '1302', debit: sgstAmount, memo: 'Input SGST' });
      if (igstAmount > 0) rawLines.push({ accountCode: '1303', debit: igstAmount, memo: 'Input IGST' });
      if (paidAmount > 0) {
        rawLines.push({
          accountCode: getSettlementAccountCode(input.paymentMethod),
          credit: paidAmount,
          memo: `${input.paymentMethod} paid to supplier`,
        });
      }
      if (balanceDue > 0) {
        rawLines.push({
          accountCode: '2001',
          credit: balanceDue,
          memo: `Payable to ${supplier.name}`,
        });
      }

      const balanced = buildBalancedJournalLines(rawLines, accounts);

      const purchase = await db.createPurchase({
        purchaseNumber,
        purchaseDate,
        supplierInvoiceRef: input.supplierInvoiceRef || undefined,
        supplierId: supplier.id,
        supplierName: supplier.name,
        supplierGstin: supplier.gstin,
        supplyType: input.supplyType,
        description: input.description,
        material: input.material,
        purity: input.purity,
        weightGrams: input.weightGrams,
        ratePerGram: input.ratePerGram,
        linkedJewelleryId: input.linkedJewelleryId || undefined,
        linkedQuantityAdded: input.linkedQuantityAdded || undefined,
        taxableAmount,
        gstRate,
        cgstAmount,
        sgstAmount,
        igstAmount,
        totalAmount,
        paidAmount,
        balanceDue,
        paymentStatus,
        dueDate: input.dueDate ? new Date(input.dueDate).toISOString() : undefined,
        createdBy: actor,
      });

      const journal = await db.createJournalEntry({
        entryNumber: db.nextJournalNumber(),
        date: purchaseDate,
        narration: `Purchase ${purchaseNumber} from ${supplier.name}`,
        referenceType: 'purchase',
        referenceId: purchase.id,
        referenceNumber: purchaseNumber,
        lines: balanced.lines,
        totalDebit: balanced.totalDebit,
        totalCredit: balanced.totalCredit,
        createdBy: actor,
      });
      await db.updatePurchase(purchase.id, { journalEntryId: journal.id });
      purchase.journalEntryId = journal.id;

      if (gstTotal > 0) {
        await db.createGstRecord({
          date: purchaseDate,
          direction: 'input',
          sourceType: 'purchase',
          sourceId: purchase.id,
          documentNumber: purchaseNumber,
          partyName: supplier.name,
          partyGstin: supplier.gstin,
          hsnCode: input.material === 'Diamond' ? '7102' : '7108',
          supplyType: input.supplyType,
          taxableAmount,
          gstRate,
          cgstAmount,
          sgstAmount,
          igstAmount,
          totalTax: gstTotal,
        });
      }

      if (paidAmount > 0) {
        await db.createPayment({
          receiptNumber: db.nextReceiptNumber('payout'),
          paymentDate: purchaseDate,
          direction: 'payout',
          partyType: 'supplier',
          partyId: supplier.id,
          partyName: supplier.name,
          referenceType: 'purchase',
          referenceId: purchase.id,
          referenceNumber: purchaseNumber,
          method: input.paymentMethod,
          amount: paidAmount,
          transactionRef: input.paymentRef || undefined,
          notes: `Initial settlement against ${purchaseNumber}`,
          journalEntryId: journal.id,
          recordedBy: actor,
        });
      }

      if (input.linkedJewelleryId && input.linkedQuantityAdded && input.linkedQuantityAdded > 0) {
        const item = await db.findJewelleryById(input.linkedJewelleryId);
        if (item) {
          await db.updateJewellery(
            item.id,
            { quantity: item.quantity + input.linkedQuantityAdded, isAvailable: true },
            actor,
            `Stock added (+${input.linkedQuantityAdded}) from purchase ${purchaseNumber}`,
            'purchased'
          );
        }
      }

      return { purchase, journal };
    });

    await recordAudit(
      req,
      'purchase.created',
      'Purchase',
      `Recorded purchase ${result.purchase.purchaseNumber} from ${supplier.name} (${settings.currencySymbol}${result.purchase.totalAmount})`,
      result.purchase.id
    );
    res.status(201).json({ purchase: result.purchase, journalEntry: result.journal });
  } catch (err) {
    next(err);
  }
});

export default router;
