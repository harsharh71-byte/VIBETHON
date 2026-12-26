import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Plus, X } from 'lucide-react';
import type { AccountRecord, JournalEntryRecord } from '../../../shared/types.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { useStore } from '../../context/StoreContext.tsx';
import { api, extractApiError } from '../../services/api.ts';
import { formatCurrency, formatDate } from '../../utils/format.ts';

type Tab = 'trial' | 'pnl' | 'balance' | 'journal' | 'coa' | 'ledger' | 'cash' | 'bank';

export function AdminAccountingPage() {
  const { settings } = useStore();
  const { hasPermission } = useAuth();
  const sym = settings?.currencySymbol || '₹';

  const [tab, setTab] = useState<Tab>('trial');
  const [accounts, setAccounts] = useState<Array<AccountRecord & { balance?: number }>>([]);
  const [entries, setEntries] = useState<JournalEntryRecord[]>([]);
  const [trial, setTrial] = useState<any>(null);
  const [pnl, setPnl] = useState<any>(null);
  const [bs, setBs] = useState<any>(null);
  const [ledgerCode, setLedgerCode] = useState('1200');
  const [ledgerData, setLedgerData] = useState<any>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const [showJeModal, setShowJeModal] = useState(false);
  const [jeNarration, setJeNarration] = useState('');
  const [jeLines, setJeLines] = useState([
    { accountCode: '1001', debit: 0, credit: 0 },
    { accountCode: '3001', debit: 0, credit: 0 },
  ]);
  const [posting, setPosting] = useState(false);

  const loadCore = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [accRes, jeRes, tbRes, pnlRes, bsRes] = await Promise.all([
        api.get('/accounting/accounts'),
        api.get('/accounting/journal'),
        api.get('/accounting/trial-balance'),
        api.get('/accounting/profit-loss'),
        api.get('/accounting/balance-sheet'),
      ]);
      setAccounts(accRes.data.accounts);
      setEntries(jeRes.data.entries);
      setTrial(tbRes.data);
      setPnl(pnlRes.data);
      setBs(bsRes.data);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load double-entry accounting books.'));
    } finally {
      setLoading(false);
    }
  }, []);

  const loadLedger = useCallback(async (code: string) => {
    try {
      const res = await api.get(`/accounting/ledger/${code}`);
      setLedgerData(res.data);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load ledger.'));
    }
  }, []);

  useEffect(() => {
    void loadCore();
  }, [loadCore]);

  useEffect(() => {
    if (tab === 'cash') void loadLedger('1001');
    else if (tab === 'bank') void loadLedger('1002');
    else if (tab === 'ledger') void loadLedger(ledgerCode);
  }, [tab, ledgerCode, loadLedger]);

  const handlePostManualJe = async (e: FormEvent) => {
    e.preventDefault();
    setPosting(true);
    setError('');
    try {
      await api.post('/accounting/journal', {
        narration: jeNarration,
        lines: jeLines,
      });
      setShowJeModal(false);
      setJeNarration('');
      setJeLines([
        { accountCode: '1001', debit: 0, credit: 0 },
        { accountCode: '3001', debit: 0, credit: 0 },
      ]);
      await loadCore();
    } catch (err) {
      setError(extractApiError(err, 'Failed to post manual journal entry.'));
    } finally {
      setPosting(false);
    }
  };

  const tabs: Array<{ id: Tab; label: string }> = [
    { id: 'trial', label: 'Trial Balance' },
    { id: 'pnl', label: 'Profit & Loss' },
    { id: 'balance', label: 'Balance Sheet' },
    { id: 'journal', label: 'Journal Entries' },
    { id: 'coa', label: 'Chart of Accounts' },
    { id: 'ledger', label: 'General Ledger' },
    { id: 'cash', label: 'Cash Book' },
    { id: 'bank', label: 'Bank Book' },
  ];

  const jeDrSum = jeLines.reduce((s, l) => s + Number(l.debit || 0), 0);
  const jeCrSum = jeLines.reduce((s, l) => s + Number(l.credit || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl font-semibold text-[#141311]">Double-Entry Accounting</h1>
          <p className="mt-1 text-sm text-[#5F594F]">
            Strictly balanced Debits = Credits across every invoice, purchase, receipt, expense, and manual journal.
          </p>
        </div>
        {hasPermission('accounting.manage') && (
          <button
            type="button"
            onClick={() => setShowJeModal(true)}
            className="inline-flex items-center gap-2 bg-[#141311] px-4 py-2.5 text-xs font-medium text-[#FAF9F6] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            New Manual Journal
          </button>
        )}
      </div>

      {error && (
        <p className="border border-[#E6C5BE] bg-[#FDF5F3] px-4 py-3 text-xs text-[#8C3B2B]" role="alert">{error}</p>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 border-b border-[#E5DFD3]">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-4 py-2.5 text-xs font-medium transition-colors border-b-2 cursor-pointer whitespace-nowrap ${
              tab === t.id
                ? 'border-[#141311] text-[#141311] bg-white'
                : 'border-transparent text-[#5F594F] hover:text-[#141311]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="h-64 animate-pulse border border-[#E5DFD3] bg-white" />
      ) : (
        <>
          {/* Trial Balance */}
          {tab === 'trial' && trial && (
            <div className="border border-[#E5DFD3] bg-white">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5DFD3] px-6 py-4">
                <h2 className="font-editorial text-xl font-semibold">Trial Balance</h2>
                <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${trial.balanced ? 'text-[#2D6242]' : 'text-[#8C3B2B]'}`}>
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  {trial.balanced ? 'Balanced (Dr = Cr)' : 'Out of Balance'}
                </span>
              </div>
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E5DFD3] bg-[#FAF9F6] text-[#5F594F]">
                  <tr>
                    <th className="px-6 py-3 font-medium">Code</th>
                    <th className="px-4 py-3 font-medium">Account</th>
                    <th className="px-4 py-3 font-medium">Type</th>
                    <th className="px-4 py-3 text-right font-medium">Closing Debit</th>
                    <th className="px-6 py-3 text-right font-medium">Closing Credit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEAE0]">
                  {trial.rows.map((r: any) => (
                    <tr key={r.code}>
                      <td className="px-6 py-2.5 font-mono">{r.code}</td>
                      <td className="px-4 py-2.5 font-medium text-[#141311]">{r.name}</td>
                      <td className="px-4 py-2.5 text-[#5F594F]">{r.type}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">{r.closingDebit > 0 ? formatCurrency(r.closingDebit, sym) : '—'}</td>
                      <td className="px-6 py-2.5 text-right font-mono tabular-nums">{r.closingCredit > 0 ? formatCurrency(r.closingCredit, sym) : '—'}</td>
                    </tr>
                  ))}
                  <tr className="border-t-2 border-[#141311] bg-[#FAF9F6] font-semibold">
                    <td colSpan={3} className="px-6 py-3">Totals</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">{formatCurrency(trial.totalDebit, sym)}</td>
                    <td className="px-6 py-3 text-right font-mono tabular-nums">{formatCurrency(trial.totalCredit, sym)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}

          {/* Profit & Loss */}
          {tab === 'pnl' && pnl && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="border border-[#E5DFD3] bg-white p-6 space-y-4">
                <h2 className="font-editorial text-xl font-semibold border-b border-[#E5DFD3] pb-2">Revenue & Gross Profit</h2>
                <div className="space-y-2 text-xs">
                  {pnl.revenueRows.map((r: any) => (
                    <div key={r.code} className="flex justify-between">
                      <span>{r.code} · {r.name}</span>
                      <span className="font-mono tabular-nums">{formatCurrency(r.amount, sym)}</span>
                    </div>
                  ))}
                  <div className="flex justify-between border-t border-[#E5DFD3] pt-2 font-semibold">
                    <span>Total Revenue</span>
                    <span className="font-mono tabular-nums">{formatCurrency(pnl.totalRevenue, sym)}</span>
                  </div>
                  <div className="flex justify-between text-[#8C3B2B]">
                    <span>Less: Cost of Goods Sold (5001)</span>
                    <span className="font-mono tabular-nums">-{formatCurrency(pnl.cogsAmount, sym)}</span>
                  </div>
                  <div className="flex justify-between border-t border-[#141311] pt-2 text-sm font-semibold">
                    <span>Gross Profit</span>
                    <span className="font-mono tabular-nums">{formatCurrency(pnl.grossProfit, sym)}</span>
                  </div>
                </div>
              </div>
              <div className="border border-[#E5DFD3] bg-white p-6 space-y-4">
                <h2 className="font-editorial text-xl font-semibold border-b border-[#E5DFD3] pb-2">Operating Expenses & Net Profit</h2>
                <div className="space-y-2 text-xs">
                  {pnl.expenseRows.map((r: any) => (
                    <div key={r.code} className="flex justify-between">
                      <span>{r.code} · {r.name}</span>
                      <span className="font-mono tabular-nums">{formatCurrency(r.amount, sym)}</span>
                    </div>
                  ))}
                  <div className="flex justify-between border-t border-[#E5DFD3] pt-2 font-semibold">
                    <span>Total Operating Expenses</span>
                    <span className="font-mono tabular-nums">{formatCurrency(pnl.totalOperatingExpenses, sym)}</span>
                  </div>
                  <div className={`flex justify-between border-t-2 border-[#141311] pt-3 text-base font-bold ${pnl.netProfit >= 0 ? 'text-[#2D6242]' : 'text-[#8C3B2B]'}`}>
                    <span>Net Profit / (Loss)</span>
                    <span className="font-mono tabular-nums">{formatCurrency(pnl.netProfit, sym)}</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Balance Sheet */}
          {tab === 'balance' && bs && (
            <div className="space-y-4">
              <div className="flex items-center justify-end text-xs font-medium text-[#2D6242]">
                <CheckCircle2 className="mr-1.5 h-4 w-4" aria-hidden="true" />
                {bs.balanced ? 'Balanced: Assets = Liabilities + Equity + Net Profit' : 'Balance Sheet Mismatch'}
              </div>
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <div className="border border-[#E5DFD3] bg-white p-6 space-y-2 text-xs">
                  <h2 className="font-editorial text-xl font-semibold border-b border-[#E5DFD3] pb-2">Assets</h2>
                  {bs.assets.map((r: any) => (
                    <div key={r.code} className="flex justify-between py-1">
                      <span>{r.code} · {r.name}</span>
                      <span className="font-mono tabular-nums">{formatCurrency(r.amount, sym)}</span>
                    </div>
                  ))}
                  <div className="flex justify-between border-t-2 border-[#141311] pt-3 text-sm font-bold">
                    <span>Total Assets</span>
                    <span className="font-mono tabular-nums">{formatCurrency(bs.totalAssets, sym)}</span>
                  </div>
                </div>
                <div className="border border-[#E5DFD3] bg-white p-6 space-y-2 text-xs">
                  <h2 className="font-editorial text-xl font-semibold border-b border-[#E5DFD3] pb-2">Liabilities & Equity</h2>
                  {bs.liabilities.map((r: any) => (
                    <div key={r.code} className="flex justify-between py-1">
                      <span>{r.code} · {r.name}</span>
                      <span className="font-mono tabular-nums">{formatCurrency(r.amount, sym)}</span>
                    </div>
                  ))}
                  {bs.equity.map((r: any) => (
                    <div key={r.code} className="flex justify-between py-1">
                      <span>{r.code} · {r.name}</span>
                      <span className="font-mono tabular-nums">{formatCurrency(r.amount, sym)}</span>
                    </div>
                  ))}
                  <div className="flex justify-between py-1 text-[#2D6242]">
                    <span>Current Period Net Profit</span>
                    <span className="font-mono tabular-nums">{formatCurrency(bs.currentPeriodNetProfit, sym)}</span>
                  </div>
                  <div className="flex justify-between border-t-2 border-[#141311] pt-3 text-sm font-bold">
                    <span>Total Liabilities & Equity</span>
                    <span className="font-mono tabular-nums">{formatCurrency(bs.totalLiabilitiesAndEquity, sym)}</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Journal Entries */}
          {tab === 'journal' && (
            <div className="space-y-4">
              {entries.map((je) => (
                <div key={je.id} className="border border-[#E5DFD3] bg-white">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5DFD3] bg-[#FAF9F6] px-6 py-3 text-xs">
                    <div>
                      <span className="font-mono font-semibold text-[#141311]">{je.entryNumber}</span>
                      <span className="mx-2 text-[#C8C0B2]">·</span>
                      <span className="text-[#5F594F]">{formatDate(je.date)}</span>
                      <span className="mx-2 text-[#C8C0B2]">·</span>
                      <span className="font-medium text-[#141311]">{je.narration}</span>
                    </div>
                    <span className="font-mono text-[11px] uppercase text-[#7E6028]">{je.referenceType}</span>
                  </div>
                  <table className="w-full text-left text-xs">
                    <tbody className="divide-y divide-[#EFEAE0]">
                      {je.lines.map((line, i) => (
                        <tr key={i}>
                          <td className="px-6 py-2 font-mono text-[#5F594F] w-24">{line.accountCode}</td>
                          <td className="px-4 py-2 font-medium text-[#141311]">{line.accountName}</td>
                          <td className="px-4 py-2 text-[#8A8275]">{line.memo || ''}</td>
                          <td className="px-4 py-2 text-right font-mono tabular-nums w-36">{line.debit > 0 ? formatCurrency(line.debit, sym) : ''}</td>
                          <td className="px-6 py-2 text-right font-mono tabular-nums w-36">{line.credit > 0 ? formatCurrency(line.credit, sym) : ''}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))}
            </div>
          )}

          {/* Chart of Accounts */}
          {tab === 'coa' && (
            <div className="border border-[#E5DFD3] bg-white overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E5DFD3] bg-[#FAF9F6] text-[#5F594F]">
                  <tr>
                    <th className="px-6 py-3 font-medium">Code</th>
                    <th className="px-4 py-3 font-medium">Account Name</th>
                    <th className="px-4 py-3 font-medium">Type</th>
                    <th className="px-4 py-3 font-medium">Group</th>
                    <th className="px-6 py-3 text-right font-medium">Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEAE0]">
                  {accounts.map((acc) => (
                    <tr key={acc.id}>
                      <td className="px-6 py-2.5 font-mono">{acc.code}</td>
                      <td className="px-4 py-2.5 font-medium text-[#141311]">{acc.name}</td>
                      <td className="px-4 py-2.5 text-[#5F594F]">{acc.type}</td>
                      <td className="px-4 py-2.5 text-[#8A8275]">{acc.subType}</td>
                      <td className="px-6 py-2.5 text-right font-mono tabular-nums">{formatCurrency(acc.balance ?? 0, sym)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* General Ledger / Cash Book / Bank Book */}
          {(tab === 'ledger' || tab === 'cash' || tab === 'bank') && ledgerData && (
            <div className="border border-[#E5DFD3] bg-white">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5DFD3] px-6 py-4">
                <div>
                  <h2 className="font-editorial text-xl font-semibold">
                    {tab === 'cash' ? 'Cash Book (1001)' : tab === 'bank' ? 'Bank Book (1002)' : `${ledgerData.account.code} — ${ledgerData.account.name}`}
                  </h2>
                  <p className="text-xs text-[#5F594F]">
                    Closing Balance: <span className="font-mono font-semibold text-[#141311]">{formatCurrency(Math.abs(ledgerData.closingBalance), sym)}</span>
                  </p>
                </div>
                {tab === 'ledger' && (
                  <select
                    value={ledgerCode}
                    onChange={(e) => setLedgerCode(e.target.value)}
                    className="border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-2 text-xs"
                  >
                    {accounts.map((a) => (
                      <option key={a.code} value={a.code}>{a.code} — {a.name}</option>
                    ))}
                  </select>
                )}
              </div>
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E5DFD3] bg-[#FAF9F6] text-[#5F594F]">
                  <tr>
                    <th className="px-6 py-3 font-medium">Date</th>
                    <th className="px-4 py-3 font-medium">JE #</th>
                    <th className="px-4 py-3 font-medium">Narration</th>
                    <th className="px-4 py-3 text-right font-medium">Debit</th>
                    <th className="px-4 py-3 text-right font-medium">Credit</th>
                    <th className="px-6 py-3 text-right font-medium">Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEAE0]">
                  {ledgerData.rows.length === 0 ? (
                    <tr><td colSpan={6} className="px-6 py-10 text-center text-[#5F594F]">No entries for this ledger account yet.</td></tr>
                  ) : (
                    ledgerData.rows.map((r: any, i: number) => (
                      <tr key={i}>
                        <td className="px-6 py-2.5 text-[#5F594F]">{formatDate(r.date)}</td>
                        <td className="px-4 py-2.5 font-mono">{r.entryNumber}</td>
                        <td className="px-4 py-2.5">{r.narration}</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums">{r.debit > 0 ? formatCurrency(r.debit, sym) : '—'}</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums">{r.credit > 0 ? formatCurrency(r.credit, sym) : '—'}</td>
                        <td className="px-6 py-2.5 text-right font-mono font-medium tabular-nums">
                          {formatCurrency(r.runningBalance, sym)} {r.balanceSide}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {/* Manual Journal Modal */}
      {showJeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form onSubmit={handlePostManualJe} className="w-full max-w-2xl border border-[#E5DFD3] bg-white p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E5DFD3] pb-3">
              <h2 className="font-editorial text-xl font-semibold">Post Manual Journal Entry</h2>
              <button type="button" onClick={() => setShowJeModal(false)} className="text-[#5F594F] cursor-pointer"><X className="h-4 w-4" /></button>
            </div>
            <div>
              <label className="block text-xs font-medium">Narration</label>
              <input required type="text" value={jeNarration} onChange={(e) => setJeNarration(e.target.value)} placeholder="Describe adjustment entry" className="mt-1 w-full border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-2 text-xs" />
            </div>
            <div className="space-y-2">
              {jeLines.map((line, i) => (
                <div key={i} className="grid grid-cols-12 gap-2">
                  <select
                    value={line.accountCode}
                    onChange={(e) => setJeLines((prev) => prev.map((l, idx) => (idx === i ? { ...l, accountCode: e.target.value } : l)))}
                    className="col-span-6 border border-[#D8D0C0] bg-[#FAF9F6] px-2.5 py-1.5 text-xs"
                  >
                    {accounts.map((a) => (
                      <option key={a.code} value={a.code}>{a.code} — {a.name}</option>
                    ))}
                  </select>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    placeholder="Debit"
                    value={line.debit || ''}
                    onChange={(e) => setJeLines((prev) => prev.map((l, idx) => (idx === i ? { ...l, debit: Number(e.target.value), credit: 0 } : l)))}
                    className="col-span-3 border border-[#D8D0C0] bg-[#FAF9F6] px-2.5 py-1.5 text-xs font-mono"
                  />
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    placeholder="Credit"
                    value={line.credit || ''}
                    onChange={(e) => setJeLines((prev) => prev.map((l, idx) => (idx === i ? { ...l, credit: Number(e.target.value), debit: 0 } : l)))}
                    className="col-span-3 border border-[#D8D0C0] bg-[#FAF9F6] px-2.5 py-1.5 text-xs font-mono"
                  />
                </div>
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <button
                type="button"
                onClick={() => setJeLines((prev) => [...prev, { accountCode: '1002', debit: 0, credit: 0 }])}
                className="text-[#7E6028] hover:underline cursor-pointer"
              >
                + Add Line
              </button>
              <span className={`font-mono ${Math.abs(jeDrSum - jeCrSum) < 0.01 && jeDrSum > 0 ? 'text-[#2D6242]' : 'text-[#8C3B2B]'}`}>
                Dr: {formatCurrency(jeDrSum, sym)} · Cr: {formatCurrency(jeCrSum, sym)}
              </span>
            </div>
            <div className="flex justify-end gap-2 border-t border-[#E5DFD3] pt-3">
              <button type="button" onClick={() => setShowJeModal(false)} className="border border-[#D8D0C0] px-4 py-2 text-xs cursor-pointer">Cancel</button>
              <button
                type="submit"
                disabled={posting || Math.abs(jeDrSum - jeCrSum) > 0.01 || jeDrSum <= 0}
                className="bg-[#141311] px-5 py-2 text-xs font-medium text-[#FAF9F6] disabled:opacity-50 cursor-pointer"
              >
                {posting ? 'Posting…' : 'Post Balanced Entry'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
