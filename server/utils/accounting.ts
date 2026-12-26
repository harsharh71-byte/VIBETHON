import type {
  AccountRecord,
  AccountType,
  GstRecord,
  InvoiceRecord,
  JournalEntryLine,
  JournalEntryRecord,
  PaymentMethod,
  PaymentRecord,
  PurchaseRecord,
} from '../../shared/types.ts';

/**
 * Exact 2-decimal currency rounding (paise precision) avoiding IEEE float drift.
 */
export function roundMoney(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Exact 3-decimal weight rounding (milligram precision).
 */
export function roundWeight(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 1000) / 1000;
}

/**
 * Return YYYY-MM-DD in Asia/Kolkata timezone for accurate Indian business day calculations.
 */
export function getIstDateKey(isoOrDate: string | Date = new Date()): string {
  const d = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return '';
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return fmt.format(d);
}

export function getIstMonthKey(isoOrDate: string | Date = new Date()): string {
  return getIstDateKey(isoOrDate).slice(0, 7);
}

/**
 * Map payment method to Cash or Bank asset account code.
 */
export function getSettlementAccountCode(method: PaymentMethod): string {
  if (method === 'Cash') return '1001'; // Cash in Hand
  if (method === 'Advance') return '2100'; // Customer Advances
  return '1002'; // Bank Account (UPI, Card, Bank transfer)
}

export interface RawJournalLine {
  accountCode: string;
  debit?: number;
  credit?: number;
  memo?: string;
}

/**
 * Validate and build a strictly balanced double-entry journal entry.
 * Rejects any entry where total debits != total credits or where no lines exist.
 */
export function buildBalancedJournalLines(
  rawLines: RawJournalLine[],
  accounts: AccountRecord[]
): { lines: JournalEntryLine[]; totalDebit: number; totalCredit: number } {
  const byCode = new Map(accounts.map((a) => [a.code, a]));
  const lines: JournalEntryLine[] = [];
  let totalDebitPaise = 0;
  let totalCreditPaise = 0;

  for (const raw of rawLines) {
    const debit = roundMoney(raw.debit ?? 0);
    const credit = roundMoney(raw.credit ?? 0);
    if (debit < 0 || credit < 0) {
      throw new Error('Journal line debit and credit values cannot be negative.');
    }
    if (debit === 0 && credit === 0) continue;

    const account = byCode.get(raw.accountCode);
    if (!account) {
      throw new Error(`Account code ${raw.accountCode} does not exist in Chart of Accounts.`);
    }

    totalDebitPaise += Math.round(debit * 100);
    totalCreditPaise += Math.round(credit * 100);

    lines.push({
      accountId: account.id,
      accountCode: account.code,
      accountName: account.name,
      accountType: account.type,
      debit,
      credit,
      memo: raw.memo,
    });
  }

  if (lines.length < 2) {
    throw new Error('A double-entry journal entry requires at least two non-zero lines.');
  }
  if (totalDebitPaise !== totalCreditPaise) {
    throw new Error(
      `Unbalanced journal entry: total debits (${totalDebitPaise / 100}) do not equal total credits (${totalCreditPaise / 100}).`
    );
  }

  return {
    lines,
    totalDebit: totalDebitPaise / 100,
    totalCredit: totalCreditPaise / 100,
  };
}

function isNormalDebit(type: AccountType): boolean {
  return type === 'Asset' || type === 'Expense';
}

export interface TrialBalanceRow {
  accountId: string;
  code: string;
  name: string;
  type: AccountType;
  debitTotal: number;
  creditTotal: number;
  closingDebit: number;
  closingCredit: number;
}

export function computeTrialBalance(
  accounts: AccountRecord[],
  entries: JournalEntryRecord[],
  endDate?: string
): { rows: TrialBalanceRow[]; totalDebit: number; totalCredit: number; balanced: boolean } {
  const endKey = endDate ? endDate.slice(0, 10) : undefined;
  const totals = new Map<string, { dr: number; cr: number }>();

  for (const entry of entries) {
    if (endKey && getIstDateKey(entry.date) > endKey) continue;
    for (const line of entry.lines) {
      const cur = totals.get(line.accountCode) ?? { dr: 0, cr: 0 };
      cur.dr += Math.round(line.debit * 100);
      cur.cr += Math.round(line.credit * 100);
      totals.set(line.accountCode, cur);
    }
  }

  const rows: TrialBalanceRow[] = [];
  let sumClosingDr = 0;
  let sumClosingCr = 0;

  for (const acc of [...accounts].sort((a, b) => a.code.localeCompare(b.code))) {
    const t = totals.get(acc.code) ?? { dr: 0, cr: 0 };
    if (t.dr === 0 && t.cr === 0) continue;

    const net = t.dr - t.cr;
    const closingDebit = net > 0 ? net / 100 : 0;
    const closingCredit = net < 0 ? Math.abs(net) / 100 : 0;
    sumClosingDr += Math.round(closingDebit * 100);
    sumClosingCr += Math.round(closingCredit * 100);

    rows.push({
      accountId: acc.id,
      code: acc.code,
      name: acc.name,
      type: acc.type,
      debitTotal: t.dr / 100,
      creditTotal: t.cr / 100,
      closingDebit,
      closingCredit,
    });
  }

  return {
    rows,
    totalDebit: sumClosingDr / 100,
    totalCredit: sumClosingCr / 100,
    balanced: sumClosingDr === sumClosingCr,
  };
}

export interface GeneralLedgerRow {
  entryId: string;
  entryNumber: string;
  date: string;
  narration: string;
  referenceNumber?: string;
  debit: number;
  credit: number;
  runningBalance: number;
  balanceSide: 'Dr' | 'Cr';
}

export function computeGeneralLedger(
  account: AccountRecord,
  entries: JournalEntryRecord[],
  startDate?: string,
  endDate?: string
): { rows: GeneralLedgerRow[]; openingBalance: number; closingBalance: number; totalDebit: number; totalCredit: number } {
  const startKey = startDate ? startDate.slice(0, 10) : undefined;
  const endKey = endDate ? endDate.slice(0, 10) : undefined;
  const normalDr = isNormalDebit(account.type);

  const sorted = [...entries].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  let runningPaise = 0;
  let openingPaise = 0;
  let totalDrPaise = 0;
  let totalCrPaise = 0;
  const rows: GeneralLedgerRow[] = [];

  for (const entry of sorted) {
    const key = getIstDateKey(entry.date);
    if (endKey && key > endKey) continue;

    for (const line of entry.lines) {
      if (line.accountCode !== account.code) continue;
      const drP = Math.round(line.debit * 100);
      const crP = Math.round(line.credit * 100);
      const delta = normalDr ? drP - crP : crP - drP;

      if (startKey && key < startKey) {
        openingPaise += delta;
        runningPaise += delta;
        continue;
      }

      runningPaise += delta;
      totalDrPaise += drP;
      totalCrPaise += crP;

      const isDrSide = normalDr ? runningPaise >= 0 : runningPaise < 0;
      rows.push({
        entryId: entry.id,
        entryNumber: entry.entryNumber,
        date: entry.date,
        narration: line.memo || entry.narration,
        referenceNumber: entry.referenceNumber,
        debit: drP / 100,
        credit: crP / 100,
        runningBalance: Math.abs(runningPaise) / 100,
        balanceSide: isDrSide ? 'Dr' : 'Cr',
      });
    }
  }

  return {
    rows,
    openingBalance: openingPaise / 100,
    closingBalance: runningPaise / 100,
    totalDebit: totalDrPaise / 100,
    totalCredit: totalCrPaise / 100,
  };
}

export interface ProfitLossSummary {
  revenueRows: Array<{ code: string; name: string; amount: number }>;
  cogsAmount: number;
  expenseRows: Array<{ code: string; name: string; amount: number }>;
  totalRevenue: number;
  grossProfit: number;
  totalOperatingExpenses: number;
  netProfit: number;
}

export function computeProfitAndLoss(
  accounts: AccountRecord[],
  entries: JournalEntryRecord[],
  startDate?: string,
  endDate?: string
): ProfitLossSummary {
  const startKey = startDate ? startDate.slice(0, 10) : undefined;
  const endKey = endDate ? endDate.slice(0, 10) : undefined;
  const accMap = new Map(accounts.map((a) => [a.code, a]));
  const revPaise = new Map<string, number>();
  const expPaise = new Map<string, number>();
  let cogsPaise = 0;

  for (const entry of entries) {
    const key = getIstDateKey(entry.date);
    if (startKey && key < startKey) continue;
    if (endKey && key > endKey) continue;

    for (const line of entry.lines) {
      const acc = accMap.get(line.accountCode);
      if (!acc) continue;
      if (acc.type === 'Revenue') {
        const netCr = Math.round((line.credit - line.debit) * 100);
        revPaise.set(acc.code, (revPaise.get(acc.code) ?? 0) + netCr);
      } else if (acc.type === 'Expense') {
        const netDr = Math.round((line.debit - line.credit) * 100);
        if (acc.code === '5001') {
          cogsPaise += netDr;
        } else {
          expPaise.set(acc.code, (expPaise.get(acc.code) ?? 0) + netDr);
        }
      }
    }
  }

  const revenueRows = Array.from(revPaise.entries())
    .filter(([, v]) => v !== 0)
    .map(([code, v]) => ({ code, name: accMap.get(code)?.name || code, amount: v / 100 }))
    .sort((a, b) => a.code.localeCompare(b.code));

  const expenseRows = Array.from(expPaise.entries())
    .filter(([, v]) => v !== 0)
    .map(([code, v]) => ({ code, name: accMap.get(code)?.name || code, amount: v / 100 }))
    .sort((a, b) => a.code.localeCompare(b.code));

  const totalRevenuePaise = Array.from(revPaise.values()).reduce((s, v) => s + v, 0);
  const totalOpExpPaise = Array.from(expPaise.values()).reduce((s, v) => s + v, 0);
  const grossProfitPaise = totalRevenuePaise - cogsPaise;
  const netProfitPaise = grossProfitPaise - totalOpExpPaise;

  return {
    revenueRows,
    cogsAmount: cogsPaise / 100,
    expenseRows,
    totalRevenue: totalRevenuePaise / 100,
    grossProfit: grossProfitPaise / 100,
    totalOperatingExpenses: totalOpExpPaise / 100,
    netProfit: netProfitPaise / 100,
  };
}

export interface BalanceSheetSummary {
  assets: Array<{ code: string; name: string; amount: number }>;
  liabilities: Array<{ code: string; name: string; amount: number }>;
  equity: Array<{ code: string; name: string; amount: number }>;
  currentPeriodNetProfit: number;
  totalAssets: number;
  totalLiabilitiesAndEquity: number;
  balanced: boolean;
}

export function computeBalanceSheet(
  accounts: AccountRecord[],
  entries: JournalEntryRecord[],
  asOfDate?: string
): BalanceSheetSummary {
  const trial = computeTrialBalance(accounts, entries, asOfDate);
  const pnl = computeProfitAndLoss(accounts, entries, undefined, asOfDate);

  const assets: Array<{ code: string; name: string; amount: number }> = [];
  const liabilities: Array<{ code: string; name: string; amount: number }> = [];
  const equity: Array<{ code: string; name: string; amount: number }> = [];

  let totalAssetPaise = 0;
  let totalLiabPaise = 0;
  let totalEqPaise = 0;

  for (const row of trial.rows) {
    const drP = Math.round(row.closingDebit * 100);
    const crP = Math.round(row.closingCredit * 100);
    if (row.type === 'Asset') {
      const val = drP - crP;
      assets.push({ code: row.code, name: row.name, amount: val / 100 });
      totalAssetPaise += val;
    } else if (row.type === 'Liability') {
      const val = crP - drP;
      liabilities.push({ code: row.code, name: row.name, amount: val / 100 });
      totalLiabPaise += val;
    } else if (row.type === 'Equity') {
      const val = crP - drP;
      equity.push({ code: row.code, name: row.name, amount: val / 100 });
      totalEqPaise += val;
    }
  }

  const netProfitPaise = Math.round(pnl.netProfit * 100);
  const totalLEPaise = totalLiabPaise + totalEqPaise + netProfitPaise;

  return {
    assets,
    liabilities,
    equity,
    currentPeriodNetProfit: pnl.netProfit,
    totalAssets: totalAssetPaise / 100,
    totalLiabilitiesAndEquity: totalLEPaise / 100,
    balanced: totalAssetPaise === totalLEPaise,
  };
}

export interface PartyLedgerLine {
  date: string;
  documentNumber: string;
  kind: 'invoice' | 'purchase' | 'payment';
  description: string;
  debit: number;
  credit: number;
  balance: number;
}

export function computeCustomerLedger(
  customerId: string,
  invoices: InvoiceRecord[],
  payments: PaymentRecord[]
): { rows: PartyLedgerLine[]; totalBilled: number; totalPaid: number; closingBalance: number } {
  const events: Array<{ date: string; documentNumber: string; kind: 'invoice' | 'payment'; description: string; debit: number; credit: number }> = [];

  for (const inv of invoices.filter((i) => i.customerId === customerId)) {
    events.push({
      date: inv.invoiceDate,
      documentNumber: inv.invoiceNumber,
      kind: 'invoice',
      description: `Sales invoice (${inv.items.length} item${inv.items.length === 1 ? '' : 's'})`,
      debit: inv.grandTotal,
      credit: 0,
    });
  }
  for (const pay of payments.filter((p) => p.partyType === 'customer' && p.partyId === customerId)) {
    events.push({
      date: pay.paymentDate,
      documentNumber: pay.receiptNumber,
      kind: 'payment',
      description: `${pay.method} receipt${pay.referenceNumber ? ` · ${pay.referenceNumber}` : ''}`,
      debit: 0,
      credit: pay.amount,
    });
  }

  events.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  let balP = 0;
  let billedP = 0;
  let paidP = 0;
  const rows: PartyLedgerLine[] = events.map((ev) => {
    const drP = Math.round(ev.debit * 100);
    const crP = Math.round(ev.credit * 100);
    balP += drP - crP;
    billedP += drP;
    paidP += crP;
    return { ...ev, balance: balP / 100 };
  });

  return {
    rows,
    totalBilled: billedP / 100,
    totalPaid: paidP / 100,
    closingBalance: balP / 100,
  };
}

export function computeSupplierLedger(
  supplierId: string,
  purchases: PurchaseRecord[],
  payments: PaymentRecord[]
): { rows: PartyLedgerLine[]; totalPurchased: number; totalPaid: number; closingBalance: number } {
  const events: Array<{ date: string; documentNumber: string; kind: 'purchase' | 'payment'; description: string; debit: number; credit: number }> = [];

  for (const pur of purchases.filter((p) => p.supplierId === supplierId)) {
    events.push({
      date: pur.purchaseDate,
      documentNumber: pur.purchaseNumber,
      kind: 'purchase',
      description: `${pur.material} ${pur.purity} purchase (${pur.weightGrams}g)`,
      debit: 0,
      credit: pur.totalAmount,
    });
  }
  for (const pay of payments.filter((p) => p.partyType === 'supplier' && p.partyId === supplierId)) {
    events.push({
      date: pay.paymentDate,
      documentNumber: pay.receiptNumber,
      kind: 'payment',
      description: `${pay.method} payment${pay.referenceNumber ? ` · ${pay.referenceNumber}` : ''}`,
      debit: pay.amount,
      credit: 0,
    });
  }

  events.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  let balP = 0;
  let purP = 0;
  let paidP = 0;
  const rows: PartyLedgerLine[] = events.map((ev) => {
    const drP = Math.round(ev.debit * 100);
    const crP = Math.round(ev.credit * 100);
    balP += crP - drP; // Payable increases on credit, decreases on debit payment
    purP += crP;
    paidP += drP;
    return { ...ev, balance: balP / 100 };
  });

  return {
    rows,
    totalPurchased: purP / 100,
    totalPaid: paidP / 100,
    closingBalance: balP / 100,
  };
}

export function computeGstSummary(records: GstRecord[], startDate?: string, endDate?: string) {
  const startKey = startDate ? startDate.slice(0, 10) : undefined;
  const endKey = endDate ? endDate.slice(0, 10) : undefined;

  const filtered = records.filter((r) => {
    const key = getIstDateKey(r.date);
    if (startKey && key < startKey) return false;
    if (endKey && key > endKey) return false;
    return true;
  });

  const sum = {
    outputTaxable: 0,
    outputCgst: 0,
    outputSgst: 0,
    outputIgst: 0,
    outputTotalTax: 0,
    inputTaxable: 0,
    inputCgst: 0,
    inputSgst: 0,
    inputIgst: 0,
    inputTotalTax: 0,
    netPayableCgst: 0,
    netPayableSgst: 0,
    netPayableIgst: 0,
    netPayableTotal: 0,
  };

  for (const r of filtered) {
    if (r.direction === 'output') {
      sum.outputTaxable = roundMoney(sum.outputTaxable + r.taxableAmount);
      sum.outputCgst = roundMoney(sum.outputCgst + r.cgstAmount);
      sum.outputSgst = roundMoney(sum.outputSgst + r.sgstAmount);
      sum.outputIgst = roundMoney(sum.outputIgst + r.igstAmount);
      sum.outputTotalTax = roundMoney(sum.outputTotalTax + r.totalTax);
    } else {
      sum.inputTaxable = roundMoney(sum.inputTaxable + r.taxableAmount);
      sum.inputCgst = roundMoney(sum.inputCgst + r.cgstAmount);
      sum.inputSgst = roundMoney(sum.inputSgst + r.sgstAmount);
      sum.inputIgst = roundMoney(sum.inputIgst + r.igstAmount);
      sum.inputTotalTax = roundMoney(sum.inputTotalTax + r.totalTax);
    }
  }

  sum.netPayableCgst = roundMoney(sum.outputCgst - sum.inputCgst);
  sum.netPayableSgst = roundMoney(sum.outputSgst - sum.inputSgst);
  sum.netPayableIgst = roundMoney(sum.outputIgst - sum.inputIgst);
  sum.netPayableTotal = roundMoney(sum.outputTotalTax - sum.inputTotalTax);

  return { summary: sum, records: filtered };
}

/**
 * Convert a numeric amount to Indian Rupee words for professional GST tax invoices.
 */
export function amountToIndianWords(amount: number): string {
  const ones = [
    '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
    'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen',
  ];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  const twoDigits = (n: number): string => {
    if (n < 20) return ones[n];
    return `${tens[Math.floor(n / 10)]}${n % 10 ? ` ${ones[n % 10]}` : ''}`;
  };

  const threeDigits = (n: number): string => {
    const h = Math.floor(n / 100);
    const rem = n % 100;
    return `${h ? `${ones[h]} Hundred${rem ? ' ' : ''}` : ''}${rem ? twoDigits(rem) : ''}`;
  };

  const whole = Math.floor(Math.abs(amount));
  const paise = Math.round((Math.abs(amount) - whole) * 100);
  if (whole === 0 && paise === 0) return 'Zero Rupees Only';

  const crore = Math.floor(whole / 10_000_000);
  const lakh = Math.floor((whole % 10_000_000) / 100_000);
  const thousand = Math.floor((whole % 100_000) / 1_000);
  const rest = whole % 1_000;

  const parts: string[] = [];
  if (crore) parts.push(`${twoDigits(crore)} Crore`);
  if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
  if (rest) parts.push(threeDigits(rest));

  const rupeesText = parts.length > 0 ? `${parts.join(' ')} Rupees` : '';
  const paiseText = paise > 0 ? `${twoDigits(paise)} Paise` : '';
  return `${[rupeesText, paiseText].filter(Boolean).join(' and ')} Only`;
}
