import { Router } from 'express';
import { db } from '../db/database.ts';
import { recordAudit, requireAuth, requirePermission, type AuthenticatedRequest } from '../middleware/auth.ts';
import {
  buildBalancedJournalLines,
  computeBalanceSheet,
  computeGeneralLedger,
  computeGstSummary,
  computeProfitAndLoss,
  computeTrialBalance,
} from '../utils/accounting.ts';
import { CreateAccountSchema, CreateJournalSchema } from '../utils/validation.ts';

const router = Router();

// Chart of Accounts
router.get('/accounts', requireAuth, requirePermission('accounting.view'), async (_req, res, next) => {
  try {
    const [accounts, entries] = await Promise.all([db.listAccounts(), db.listJournalEntries()]);
    const trial = computeTrialBalance(accounts, entries);
    const balMap = new Map(trial.rows.map((r) => [r.code, r]));

    const enriched = accounts.map((acc) => {
      const row = balMap.get(acc.code);
      const isNormalDr = acc.type === 'Asset' || acc.type === 'Expense';
      const balance = row
        ? isNormalDr
          ? row.closingDebit - row.closingCredit
          : row.closingCredit - row.closingDebit
        : 0;
      return { ...acc, balance };
    });

    res.json({ accounts: enriched });
  } catch (err) {
    next(err);
  }
});

router.post('/accounts', requireAuth, requirePermission('accounting.manage'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = CreateAccountSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid account details.' });
      return;
    }

    const created = await db.createAccount(parsed.data);
    await recordAudit(
      req,
      'account.created',
      'Account',
      `Created ledger account ${created.code} — ${created.name} (${created.type})`,
      created.id
    );
    res.status(201).json({ account: created });
  } catch (err) {
    next(err);
  }
});

// Journal Entries
router.get('/journal', requireAuth, requirePermission('accounting.view'), async (_req, res, next) => {
  try {
    const entries = await db.listJournalEntries();
    res.json({ entries });
  } catch (err) {
    next(err);
  }
});

router.post('/journal', requireAuth, requirePermission('accounting.manage'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = CreateJournalSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid journal entry.' });
      return;
    }

    const accounts = await db.listAccounts();
    let balanced;
    try {
      balanced = buildBalancedJournalLines(parsed.data.lines, accounts);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
      return;
    }

    const date = parsed.data.date ? new Date(parsed.data.date).toISOString() : new Date().toISOString();
    const entry = await db.createJournalEntry({
      entryNumber: db.nextJournalNumber(),
      date,
      narration: parsed.data.narration,
      referenceType: 'manual',
      referenceNumber: parsed.data.referenceNumber || undefined,
      lines: balanced.lines,
      totalDebit: balanced.totalDebit,
      totalCredit: balanced.totalCredit,
      createdBy: req.user?.name || 'Accountant',
    });

    await recordAudit(
      req,
      'journal.created',
      'JournalEntry',
      `Posted manual journal ${entry.entryNumber} (${entry.totalDebit} Dr / Cr): ${entry.narration}`,
      entry.id
    );
    res.status(201).json({ entry });
  } catch (err) {
    next(err);
  }
});

// General Ledger (also powers Cash Book 1001 & Bank Book 1002)
router.get('/ledger/:code', requireAuth, requirePermission('accounting.view'), async (req, res, next) => {
  try {
    const code = String(req.params.code);
    const startDate = typeof req.query.startDate === 'string' && req.query.startDate ? req.query.startDate : undefined;
    const endDate = typeof req.query.endDate === 'string' && req.query.endDate ? req.query.endDate : undefined;

    const [accounts, entries] = await Promise.all([db.listAccounts(), db.listJournalEntries()]);
    const account = accounts.find((a) => a.code === code);
    if (!account) {
      res.status(404).json({ error: `Account code ${code} not found.` });
      return;
    }

    const ledger = computeGeneralLedger(account, entries, startDate, endDate);
    res.json({ account, ...ledger });
  } catch (err) {
    next(err);
  }
});

// Trial Balance
router.get('/trial-balance', requireAuth, requirePermission('accounting.view'), async (req, res, next) => {
  try {
    const endDate = typeof req.query.endDate === 'string' && req.query.endDate ? req.query.endDate : undefined;
    const [accounts, entries] = await Promise.all([db.listAccounts(), db.listJournalEntries()]);
    res.json(computeTrialBalance(accounts, entries, endDate));
  } catch (err) {
    next(err);
  }
});

// Profit & Loss Statement
router.get('/profit-loss', requireAuth, requirePermission('accounting.view'), async (req, res, next) => {
  try {
    const startDate = typeof req.query.startDate === 'string' && req.query.startDate ? req.query.startDate : undefined;
    const endDate = typeof req.query.endDate === 'string' && req.query.endDate ? req.query.endDate : undefined;
    const [accounts, entries] = await Promise.all([db.listAccounts(), db.listJournalEntries()]);
    res.json(computeProfitAndLoss(accounts, entries, startDate, endDate));
  } catch (err) {
    next(err);
  }
});

// Balance Sheet
router.get('/balance-sheet', requireAuth, requirePermission('accounting.view'), async (req, res, next) => {
  try {
    const asOfDate = typeof req.query.asOfDate === 'string' && req.query.asOfDate ? req.query.asOfDate : undefined;
    const [accounts, entries] = await Promise.all([db.listAccounts(), db.listJournalEntries()]);
    res.json(computeBalanceSheet(accounts, entries, asOfDate));
  } catch (err) {
    next(err);
  }
});

// GST Report
router.get('/gst-report', requireAuth, requirePermission('gst.view'), async (req, res, next) => {
  try {
    const startDate = typeof req.query.startDate === 'string' && req.query.startDate ? req.query.startDate : undefined;
    const endDate = typeof req.query.endDate === 'string' && req.query.endDate ? req.query.endDate : undefined;
    const records = await db.listGstRecords();
    res.json(computeGstSummary(records, startDate, endDate));
  } catch (err) {
    next(err);
  }
});

// GST Excel-compatible CSV Export (with UTF-8 BOM)
router.get('/gst-export', requireAuth, requirePermission('gst.view'), async (req, res, next) => {
  try {
    const startDate = typeof req.query.startDate === 'string' && req.query.startDate ? req.query.startDate : undefined;
    const endDate = typeof req.query.endDate === 'string' && req.query.endDate ? req.query.endDate : undefined;
    const { records } = computeGstSummary(await db.listGstRecords(), startDate, endDate);

    const escapeCsv = (val: unknown): string => {
      const str = String(val ?? '');
      return str.includes(',') || str.includes('"') || str.includes('\n')
        ? `"${str.replace(/"/g, '""')}"`
        : str;
    };

    const headers = [
      'Date',
      'Direction',
      'Document Type',
      'Document No',
      'Party Name',
      'GSTIN',
      'HSN',
      'Supply Type',
      'Taxable Amount',
      'GST Rate (%)',
      'CGST',
      'SGST',
      'IGST',
      'Total Tax',
    ];

    const rows = records.map((r) =>
      [
        r.date.slice(0, 10),
        r.direction.toUpperCase(),
        r.sourceType.toUpperCase(),
        r.documentNumber,
        r.partyName,
        r.partyGstin || '',
        r.hsnCode,
        r.supplyType === 'intra_state' ? 'Intra-State' : 'Inter-State',
        r.taxableAmount,
        r.gstRate,
        r.cgstAmount,
        r.sgstAmount,
        r.igstAmount,
        r.totalTax,
      ]
        .map(escapeCsv)
        .join(',')
    );

    const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="aurelia-gst-report.csv"');
    res.send(csv);
  } catch (err) {
    next(err);
  }
});

// Audit Logs
router.get('/audit-logs', requireAuth, requirePermission('settings.manage'), async (_req, res, next) => {
  try {
    const logs = await db.listAuditLogs(200);
    res.json({ logs });
  } catch (err) {
    next(err);
  }
});

export default router;
