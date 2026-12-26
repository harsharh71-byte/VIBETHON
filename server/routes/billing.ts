import { Router } from 'express';
import { db } from '../db/database.ts';
import { recordAudit, requireAuth, requirePermission, type AuthenticatedRequest } from '../middleware/auth.ts';
import {
  amountToIndianWords,
  buildBalancedJournalLines,
  getSettlementAccountCode,
  roundMoney,
} from '../utils/accounting.ts';
import { calculateInvoiceLine, calculateInvoiceTotals } from '../utils/billing.ts';
import { CreateInvoiceSchema } from '../utils/validation.ts';

const router = Router();

router.get('/invoices', requireAuth, requirePermission('billing.view'), async (_req, res, next) => {
  try {
    const invoices = await db.listInvoices();
    res.json({ invoices });
  } catch (err) {
    next(err);
  }
});

router.get('/invoices/:id', requireAuth, requirePermission('billing.view'), async (req, res, next) => {
  try {
    const invoice = await db.findInvoiceById(String(req.params.id));
    if (!invoice) {
      res.status(404).json({ error: 'Invoice not found.' });
      return;
    }
    const settings = await db.getSettings();
    res.json({
      invoice,
      amountInWords: amountToIndianWords(invoice.grandTotal),
      settings,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/invoices', requireAuth, requirePermission('billing.create'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = CreateInvoiceSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid invoice payload.' });
      return;
    }

    const input = parsed.data;
    const customer = await db.findCustomerById(input.customerId);
    if (!customer) {
      res.status(404).json({ error: 'Selected customer was not found.' });
      return;
    }

    const [settings, accounts] = await Promise.all([db.getSettings(), db.listAccounts()]);
    const defaultGstRate = settings.taxPercentage;
    const customerStateCode = customer.stateCode || settings.stateCode;
    const supplyType =
      input.supplyType ?? (customerStateCode === settings.stateCode ? 'intra_state' : 'inter_state');

    const result = await db.runTransaction(async () => {
      const calculatedLines = [];
      for (const rawLine of input.items) {
        let linkedCost: number | undefined;
        if (rawLine.jewelleryId) {
          const item = await db.findJewelleryById(rawLine.jewelleryId);
          if (!item) {
            const err: any = new Error(`Catalogue item ${rawLine.designId} was not found.`);
            err.status = 404;
            throw err;
          }
          if (item.quantity < rawLine.quantity) {
            const err: any = new Error(
              `Insufficient stock for ${item.name} (${item.designId}): available ${item.quantity}, requested ${rawLine.quantity}.`
            );
            err.status = 400;
            throw err;
          }
          linkedCost = item.costPrice;
        }

        const line = calculateInvoiceLine(
          {
            ...rawLine,
            gstRate: rawLine.gstRate ?? defaultGstRate,
            costEstimate: linkedCost,
          },
          supplyType
        );
        calculatedLines.push(line);
      }

      const totals = calculateInvoiceTotals(calculatedLines, input.extraDiscount ?? 0);
      const initialPaid = roundMoney(Math.min(totals.grandTotal, Math.max(0, input.initialPaymentAmount ?? 0)));
      const balanceDue = roundMoney(Math.max(0, totals.grandTotal - initialPaid));
      const paymentStatus = balanceDue === 0 ? 'paid' : initialPaid > 0 ? 'partial' : 'unpaid';

      const invoiceNumber = db.nextInvoiceNumber(settings.invoicePrefix || 'AUR-INV-');
      const invoiceDate = input.invoiceDate ? new Date(input.invoiceDate).toISOString() : new Date().toISOString();
      const actor = req.user?.name || 'Staff';

      // Build balanced double-entry journal lines for the GST invoice + COGS + optional initial receipt
      const rawJeLines: Array<{ accountCode: string; debit?: number; credit?: number; memo?: string }> = [];
      if (initialPaid > 0) {
        rawJeLines.push({
          accountCode: getSettlementAccountCode(input.initialPaymentMethod),
          debit: initialPaid,
          memo: `${input.initialPaymentMethod} received at billing`,
        });
      }
      if (balanceDue > 0) {
        rawJeLines.push({
          accountCode: '1100',
          debit: balanceDue,
          memo: `Receivable from ${customer.name}`,
        });
      }
      rawJeLines.push({
        accountCode: '4001',
        credit: totals.taxableTotal,
        memo: `Sales revenue ${invoiceNumber}`,
      });
      if (totals.cgstTotal > 0) rawJeLines.push({ accountCode: '2201', credit: totals.cgstTotal, memo: 'Output CGST' });
      if (totals.sgstTotal > 0) rawJeLines.push({ accountCode: '2202', credit: totals.sgstTotal, memo: 'Output SGST' });
      if (totals.igstTotal > 0) rawJeLines.push({ accountCode: '2203', credit: totals.igstTotal, memo: 'Output IGST' });
      if (totals.roundOff > 0) rawJeLines.push({ accountCode: '4009', credit: totals.roundOff, memo: 'Invoice round-off' });
      if (totals.roundOff < 0)
        rawJeLines.push({ accountCode: '5109', debit: Math.abs(totals.roundOff), memo: 'Invoice round-off' });

      if (totals.totalCogs > 0) {
        rawJeLines.push({ accountCode: '5001', debit: totals.totalCogs, memo: 'Cost of goods sold' });
        rawJeLines.push({ accountCode: '1200', credit: totals.totalCogs, memo: 'Inventory reduction' });
      }

      const balanced = buildBalancedJournalLines(rawJeLines, accounts);
      const jeNumber = db.nextJournalNumber();

      const invoice = await db.createInvoice({
        invoiceNumber,
        invoiceDate,
        dueDate: input.dueDate ? new Date(input.dueDate).toISOString() : undefined,
        customerId: customer.id,
        customerName: customer.name,
        customerPhone: customer.phone,
        customerAddress: customer.address,
        customerGstin: customer.gstin,
        customerState: customer.stateName || settings.stateName,
        customerStateCode,
        supplyType,
        items: calculatedLines,
        ...totals,
        paidAmount: initialPaid,
        balanceDue,
        paymentStatus,
        notes: input.notes,
        createdBy: actor,
      });

      const journal = await db.createJournalEntry({
        entryNumber: jeNumber,
        date: invoiceDate,
        narration: `Sales invoice ${invoiceNumber} — ${customer.name}`,
        referenceType: 'invoice',
        referenceId: invoice.id,
        referenceNumber: invoiceNumber,
        lines: balanced.lines,
        totalDebit: balanced.totalDebit,
        totalCredit: balanced.totalCredit,
        createdBy: actor,
      });

      await db.updateInvoice(invoice.id, { journalEntryId: journal.id });
      invoice.journalEntryId = journal.id;

      // Record GST output entry
      if (totals.gstTotal > 0) {
        await db.createGstRecord({
          date: invoiceDate,
          direction: 'output',
          sourceType: 'invoice',
          sourceId: invoice.id,
          documentNumber: invoiceNumber,
          partyName: customer.name,
          partyGstin: customer.gstin,
          hsnCode: calculatedLines[0]?.hsnCode || '7113',
          supplyType,
          taxableAmount: totals.taxableTotal,
          gstRate: calculatedLines[0]?.gstRate ?? defaultGstRate,
          cgstAmount: totals.cgstTotal,
          sgstAmount: totals.sgstTotal,
          igstAmount: totals.igstTotal,
          totalTax: totals.gstTotal,
        });
      }

      // Record payment receipt if initial payment was collected
      let payment = null;
      if (initialPaid > 0) {
        payment = await db.createPayment({
          receiptNumber: db.nextReceiptNumber('receipt'),
          paymentDate: invoiceDate,
          direction: 'receipt',
          partyType: 'customer',
          partyId: customer.id,
          partyName: customer.name,
          referenceType: 'invoice',
          referenceId: invoice.id,
          referenceNumber: invoiceNumber,
          method: input.initialPaymentMethod,
          amount: initialPaid,
          transactionRef: input.initialPaymentRef || undefined,
          notes: `Payment recorded with invoice ${invoiceNumber}`,
          journalEntryId: journal.id,
          recordedBy: actor,
        });
      }

      // Automatically decrement inventory stock for linked catalogue items
      for (const line of calculatedLines) {
        if (!line.jewelleryId) continue;
        const item = await db.findJewelleryById(line.jewelleryId);
        if (!item) continue;
        const nextQty = Math.max(0, item.quantity - line.quantity);
        await db.updateJewellery(
          item.id,
          { quantity: nextQty, isAvailable: nextQty > 0 },
          actor,
          `Sold ${line.quantity} unit(s) on invoice ${invoiceNumber}`,
          'billed'
        );
      }

      return { invoice, journal, payment };
    });

    await recordAudit(
      req,
      'invoice.created',
      'Invoice',
      `Created GST invoice ${result.invoice.invoiceNumber} for ${customer.name} (${settings.currencySymbol}${result.invoice.grandTotal})`,
      result.invoice.id
    );

    res.status(201).json({
      invoice: result.invoice,
      journalEntry: result.journal,
      payment: result.payment,
      amountInWords: amountToIndianWords(result.invoice.grandTotal),
    });
  } catch (err) {
    next(err);
  }
});

export default router;
