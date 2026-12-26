import { Router } from 'express';
import multer from 'multer';
import { db } from '../db/database.ts';
import { recordAudit, requireAuth, requirePermission, type AuthenticatedRequest } from '../middleware/auth.ts';
import { parseReceiptWithOcr } from '../services/geminiService.ts';
import {
  buildBalancedJournalLines,
  getIstDateKey,
  getIstMonthKey,
  getSettlementAccountCode,
  roundMoney,
} from '../utils/accounting.ts';
import { CreateExpenseSchema } from '../utils/validation.ts';

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype === 'image/jpeg' || file.mimetype === 'image/png' || file.mimetype === 'image/webp') {
      cb(null, true);
    } else {
      cb(new Error('Only JPG, PNG, or WEBP receipt images are supported for OCR scanning.'));
    }
  },
});

const EXPENSE_ACCOUNT_MAP: Record<string, string> = {
  'Showroom Rent': '5101',
  'Salaries & Wages': '5102',
  'Electricity & Utilities': '5103',
  'Hallmark & Assay Fees': '5104',
  'Packaging & Security': '5105',
  'Marketing & Promotion': '5106',
  'Bank & UPI Charges': '5107',
  'Miscellaneous Expenses': '5109',
};

const INCOME_ACCOUNT_MAP: Record<string, string> = {
  'Making & Repair Income': '4002',
  'Other Business Income': '4009',
  'Jewellery Sales Revenue': '4001',
};

router.get('/', requireAuth, requirePermission('expenses.manage'), async (_req, res, next) => {
  try {
    const expenses = await db.listExpenses();
    const todayKey = getIstDateKey();
    const monthKey = getIstMonthKey();
    const yearKey = todayKey.slice(0, 4);

    const summarize = (list: typeof expenses) => ({
      expense: roundMoney(list.filter((e) => e.kind === 'expense').reduce((s, e) => s + e.totalAmount, 0)),
      income: roundMoney(list.filter((e) => e.kind === 'income').reduce((s, e) => s + e.totalAmount, 0)),
    });

    const summaries = {
      daily: summarize(expenses.filter((e) => getIstDateKey(e.date) === todayKey)),
      monthly: summarize(expenses.filter((e) => getIstMonthKey(e.date) === monthKey)),
      yearly: summarize(expenses.filter((e) => getIstDateKey(e.date).slice(0, 4) === yearKey)),
    };

    res.json({ expenses, summaries });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAuth, requirePermission('expenses.manage'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = CreateExpenseSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid income/expense details.' });
      return;
    }

    const input = parsed.data;
    const accounts = await db.listAccounts();
    const amount = roundMoney(input.amount);
    const gstAmount = roundMoney(input.gstAmount ?? 0);
    const totalAmount = roundMoney(amount + gstAmount);
    const date = input.date ? new Date(input.date).toISOString() : new Date().toISOString();
    const actor = req.user?.name || 'Accountant';
    const settlementCode = getSettlementAccountCode(input.paymentMethod === 'Advance' ? 'Bank' : input.paymentMethod);

    const result = await db.runTransaction(async () => {
      const voucherNumber = db.nextExpenseNumber(input.kind);
      const rawLines: Array<{ accountCode: string; debit?: number; credit?: number; memo?: string }> = [];

      if (input.kind === 'expense') {
        const expCode = EXPENSE_ACCOUNT_MAP[input.category] || '5109';
        rawLines.push({ accountCode: expCode, debit: amount, memo: input.description });
        if (gstAmount > 0) {
          if (input.supplyType === 'inter_state') {
            rawLines.push({ accountCode: '1303', debit: gstAmount, memo: 'Input IGST on expense' });
          } else {
            const half = roundMoney(gstAmount / 2);
            const rest = roundMoney(gstAmount - half);
            rawLines.push({ accountCode: '1301', debit: half, memo: 'Input CGST on expense' });
            rawLines.push({ accountCode: '1302', debit: rest, memo: 'Input SGST on expense' });
          }
        }
        rawLines.push({ accountCode: settlementCode, credit: totalAmount, memo: `${input.paymentMethod} paid` });
      } else {
        const incCode = INCOME_ACCOUNT_MAP[input.category] || '4009';
        rawLines.push({ accountCode: settlementCode, debit: totalAmount, memo: `${input.paymentMethod} received` });
        rawLines.push({ accountCode: incCode, credit: amount, memo: input.description });
        if (gstAmount > 0) {
          if (input.supplyType === 'inter_state') {
            rawLines.push({ accountCode: '2203', credit: gstAmount, memo: 'Output IGST on income' });
          } else {
            const half = roundMoney(gstAmount / 2);
            const rest = roundMoney(gstAmount - half);
            rawLines.push({ accountCode: '2201', credit: half, memo: 'Output CGST on income' });
            rawLines.push({ accountCode: '2202', credit: rest, memo: 'Output SGST on income' });
          }
        }
      }

      const balanced = buildBalancedJournalLines(rawLines, accounts);
      const journal = await db.createJournalEntry({
        entryNumber: db.nextJournalNumber(),
        date,
        narration: `${input.kind === 'expense' ? 'Expense' : 'Income'} ${voucherNumber}: ${input.description}`,
        referenceType: input.kind,
        referenceNumber: voucherNumber,
        lines: balanced.lines,
        totalDebit: balanced.totalDebit,
        totalCredit: balanced.totalCredit,
        createdBy: actor,
      });

      const record = await db.createExpense({
        voucherNumber,
        date,
        kind: input.kind,
        category: input.category,
        description: input.description,
        vendorOrSource: input.vendorOrSource,
        paymentMethod: input.paymentMethod,
        amount,
        gstAmount,
        supplyType: input.supplyType,
        totalAmount,
        referenceNo: input.referenceNo || undefined,
        journalEntryId: journal.id,
        recordedBy: actor,
      });

      if (gstAmount > 0) {
        const half = roundMoney(gstAmount / 2);
        const rest = roundMoney(gstAmount - half);
        await db.createGstRecord({
          date,
          direction: input.kind === 'expense' ? 'input' : 'output',
          sourceType: 'expense',
          sourceId: record.id,
          documentNumber: voucherNumber,
          partyName: input.vendorOrSource,
          hsnCode: '9983',
          supplyType: input.supplyType,
          taxableAmount: amount,
          gstRate: amount > 0 ? roundMoney((gstAmount / amount) * 100) : 0,
          cgstAmount: input.supplyType === 'intra_state' ? half : 0,
          sgstAmount: input.supplyType === 'intra_state' ? rest : 0,
          igstAmount: input.supplyType === 'inter_state' ? gstAmount : 0,
          totalTax: gstAmount,
        });
      }

      return { record, journal };
    });

    await recordAudit(
      req,
      `${result.record.kind}.recorded`,
      'Expense',
      `Recorded ${result.record.kind} ${result.record.voucherNumber}: ${result.record.category} (${result.record.totalAmount})`,
      result.record.id
    );
    res.status(201).json({ record: result.record, journalEntry: result.journal });
  } catch (err) {
    next(err);
  }
});

// Gemini Multimodal Receipt OCR Scanner
router.post(
  '/ocr-receipt',
  requireAuth,
  requirePermission('expenses.manage'),
  upload.single('receipt'),
  async (req, res, next) => {
    try {
      if (!req.file) {
        res.status(400).json({ error: 'Please upload a receipt image (JPG, PNG, or WEBP).' });
        return;
      }
      const base64 = req.file.buffer.toString('base64');
      const extracted = await parseReceiptWithOcr(base64, req.file.mimetype);
      res.json({ extracted });
    } catch (err: any) {
      res.status(err?.status || 502).json({
        error: err?.message || 'Receipt OCR extraction failed.',
      });
    }
  }
);

export default router;
