import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  SEED_ACCOUNTS,
  SEED_EXPENSES,
  SEED_INVOICES,
  SEED_JOURNAL_ENTRIES,
  SEED_PAYMENTS,
  SEED_PURCHASES,
} from '../db/seedData.ts';
import {
  amountToIndianWords,
  buildBalancedJournalLines,
  computeBalanceSheet,
  computeCustomerLedger,
  computeGeneralLedger,
  computeProfitAndLoss,
  computeSupplierLedger,
  computeTrialBalance,
} from './accounting.ts';
import { calculateInvoiceLine, calculateInvoiceTotals } from './billing.ts';
import { hasPermission, isWorkspaceRole } from './rbac.ts';

describe('Indian GST Jewellery Billing Engine', () => {
  it('calculates intra-state CGST + SGST split and net gold weight correctly', () => {
    const line = calculateInvoiceLine(
      {
        designId: 'AUR-G-101',
        name: 'Gold Necklace',
        material: 'Gold',
        purity: '22K',
        quantity: 1,
        grossWeightGrams: 12.5,
        stoneWeightGrams: 2.5,
        ratePerGram: 7000,
        wastagePercentage: 10,
        makingChargeType: 'per_gram',
        makingChargeInput: 500,
        stoneValue: 4000,
        discountAmount: 1000,
        gstRate: 3,
      },
      'intra_state'
    );

    assert.equal(line.netMetalWeightGrams, 10);
    assert.equal(line.metalValue, 70000);
    assert.equal(line.wastageCharge, 7000);
    assert.equal(line.makingCharges, 5000);
    assert.equal(line.stoneValue, 4000);
    // Subtotal = 86,000 - 1,000 discount = 85,000
    assert.equal(line.taxableAmount, 85000);
    assert.equal(line.cgstAmount, 1275);
    assert.equal(line.sgstAmount, 1275);
    assert.equal(line.igstAmount, 0);
    assert.equal(line.lineTotal, 87550);
  });

  it('calculates inter-state IGST and invoice round-off correctly', () => {
    const line = calculateInvoiceLine(
      {
        designId: 'AUR-G-202',
        name: 'Gold Bangle',
        material: 'Gold',
        purity: '22K',
        quantity: 1,
        grossWeightGrams: 5.125,
        stoneWeightGrams: 0.125,
        ratePerGram: 7211,
        wastagePercentage: 0,
        makingChargeType: 'fixed',
        makingChargeInput: 1000,
        stoneValue: 0,
        gstRate: 3,
      },
      'inter_state'
    );

    assert.equal(line.cgstAmount, 0);
    assert.equal(line.sgstAmount, 0);
    assert.ok(line.igstAmount > 0);
    const totals = calculateInvoiceTotals([line]);
    assert.equal(totals.grandTotal, Math.round(totals.taxableTotal + totals.gstTotal));
    assert.ok(Math.abs(totals.roundOff) <= 0.5);
  });
});

describe('Double-Entry Accounting Engine', () => {
  it('rejects unbalanced journal entries strictly', () => {
    assert.throws(
      () =>
        buildBalancedJournalLines(
          [
            { accountCode: '1001', debit: 1000 },
            { accountCode: '4001', credit: 999.5 },
          ],
          SEED_ACCOUNTS
        ),
      /Unbalanced journal entry/
    );
  });

  it('rejects journal entries with unknown account codes', () => {
    assert.throws(
      () =>
        buildBalancedJournalLines(
          [
            { accountCode: '9999', debit: 1000 },
            { accountCode: '1001', credit: 1000 },
          ],
          SEED_ACCOUNTS
        ),
      /does not exist/
    );
  });

  it('keeps seeded Trial Balance and Balance Sheet strictly balanced', () => {
    const trial = computeTrialBalance(SEED_ACCOUNTS, SEED_JOURNAL_ENTRIES);
    assert.equal(trial.balanced, true, `Trial balance mismatch: Dr ${trial.totalDebit} vs Cr ${trial.totalCredit}`);
    assert.ok(trial.totalDebit > 0);

    const bs = computeBalanceSheet(SEED_ACCOUNTS, SEED_JOURNAL_ENTRIES);
    assert.equal(
      bs.balanced,
      true,
      `Balance sheet mismatch: Assets ${bs.totalAssets} vs L+E ${bs.totalLiabilitiesAndEquity}`
    );

    const pnl = computeProfitAndLoss(SEED_ACCOUNTS, SEED_JOURNAL_ENTRIES);
    assert.ok(pnl.totalRevenue > 0);
    assert.ok(pnl.totalOperatingExpenses >= SEED_EXPENSES.reduce((s, e) => s + e.amount, 0));
    assert.equal(pnl.grossProfit, Math.round((pnl.totalRevenue - pnl.cogsAmount) * 100) / 100);
    assert.equal(pnl.netProfit, Math.round((pnl.grossProfit - pnl.totalOperatingExpenses) * 100) / 100);
  });

  it('computes General Ledger running balance for Cash in Hand accurately', () => {
    const cashAcc = SEED_ACCOUNTS.find((a) => a.code === '1001')!;
    const gl = computeGeneralLedger(cashAcc, SEED_JOURNAL_ENTRIES);
    assert.ok(gl.rows.length >= 2);
    // Opening 250,000 - Hallmark cash expense 4,200 = 245,800
    assert.equal(gl.closingBalance, 245800);
  });

  it('computes Customer and Supplier party ledgers accurately', () => {
    const custLedger = computeCustomerLedger('cust-1', SEED_INVOICES, SEED_PAYMENTS);
    assert.equal(custLedger.totalBilled, SEED_INVOICES[0].grandTotal);
    assert.equal(custLedger.totalPaid, 150000);
    assert.equal(custLedger.closingBalance, SEED_INVOICES[0].balanceDue);

    const supLedger = computeSupplierLedger('sup-1', SEED_PURCHASES, SEED_PAYMENTS);
    assert.equal(supLedger.totalPurchased, SEED_PURCHASES[0].totalAmount);
    assert.equal(supLedger.totalPaid, 200000);
    assert.equal(supLedger.closingBalance, SEED_PURCHASES[0].balanceDue);
  });

  it('formats Indian Rupee amounts into words cleanly', () => {
    assert.equal(amountToIndianWords(0), 'Zero Rupees Only');
    assert.equal(amountToIndianWords(125450), 'One Lakh Twenty Five Thousand Four Hundred Fifty Rupees Only');
    assert.equal(amountToIndianWords(1500.5), 'One Thousand Five Hundred Rupees and Fifty Paise Only');
  });
});

describe('Role-Based Access Control (RBAC)', () => {
  it('enforces distinct permissions for admin, manager, accountant, staff, and customer', () => {
    assert.equal(isWorkspaceRole('admin'), true);
    assert.equal(isWorkspaceRole('accountant'), true);
    assert.equal(isWorkspaceRole('customer'), false);

    assert.equal(hasPermission('admin', 'users.manage'), true);
    assert.equal(hasPermission('manager', 'users.manage'), false);
    assert.equal(hasPermission('manager', 'rates.manage'), true);
    assert.equal(hasPermission('accountant', 'accounting.manage'), true);
    assert.equal(hasPermission('accountant', 'inventory.manage'), false);
    assert.equal(hasPermission('staff', 'billing.create'), true);
    assert.equal(hasPermission('staff', 'accounting.view'), false);
    assert.equal(hasPermission('customer', 'billing.view'), false);
  });
});
