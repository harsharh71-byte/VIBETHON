import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Plus, ScanLine, X } from 'lucide-react';
import type { ExpenseRecord, GstSupplyType, PaymentMethod } from '../../../shared/types.ts';
import { useStore } from '../../context/StoreContext.tsx';
import { api, extractApiError } from '../../services/api.ts';
import { formatCurrency, formatDate } from '../../utils/format.ts';

const EXPENSE_CATEGORIES = [
  'Showroom Rent',
  'Salaries & Wages',
  'Electricity & Utilities',
  'Hallmark & Assay Fees',
  'Packaging & Security',
  'Marketing & Promotion',
  'Bank & UPI Charges',
  'Miscellaneous Expenses',
];

const INCOME_CATEGORIES = ['Making & Repair Income', 'Other Business Income'];

interface PeriodSummary {
  expense: number;
  income: number;
}

export function AdminExpensesPage() {
  const { settings } = useStore();
  const sym = settings?.currencySymbol || '₹';
  const fileRef = useRef<HTMLInputElement>(null);

  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [summaries, setSummaries] = useState<{ daily: PeriodSummary; monthly: PeriodSummary; yearly: PeriodSummary } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [ocrNote, setOcrNote] = useState('');

  const [form, setForm] = useState({
    kind: 'expense' as 'expense' | 'income',
    date: new Date().toISOString().slice(0, 10),
    category: 'Hallmark & Assay Fees',
    description: '',
    vendorOrSource: '',
    paymentMethod: 'Cash' as PaymentMethod,
    amount: 0,
    gstAmount: 0,
    supplyType: 'intra_state' as GstSupplyType,
    referenceNo: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get<{
        expenses: ExpenseRecord[];
        summaries: { daily: PeriodSummary; monthly: PeriodSummary; yearly: PeriodSummary };
      }>('/expenses');
      setExpenses(res.data.expenses);
      setSummaries(res.data.summaries);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load income and expense records.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleScanReceipt = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setScanning(true);
    setOcrNote('');
    setError('');
    try {
      const fd = new FormData();
      fd.append('receipt', file);
      const res = await api.post<{ extracted: Record<string, any> }>('/expenses/ocr-receipt', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const ext = res.data.extracted;
      setShowForm(true);
      setForm((prev) => ({
        ...prev,
        kind: 'expense',
        vendorOrSource: ext.vendorName || prev.vendorOrSource,
        date: ext.date || prev.date,
        referenceNo: ext.invoiceNumber || prev.referenceNo,
        category: EXPENSE_CATEGORIES.includes(ext.category) ? ext.category : prev.category,
        description: ext.description || prev.description,
        amount: typeof ext.subtotalAmount === 'number' ? ext.subtotalAmount : typeof ext.totalAmount === 'number' ? ext.totalAmount - (ext.gstAmount || 0) : prev.amount,
        gstAmount: typeof ext.gstAmount === 'number' ? ext.gstAmount : prev.gstAmount,
      }));
      setOcrNote('Receipt scanned via AI OCR. Please review extracted values before posting.');
    } catch (err) {
      setError(extractApiError(err, 'Receipt OCR scan failed.'));
    } finally {
      setScanning(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api.post('/expenses', form);
      setShowForm(false);
      setOcrNote('');
      setForm((prev) => ({ ...prev, description: '', vendorOrSource: '', amount: 0, gstAmount: 0, referenceNo: '' }));
      await loadData();
    } catch (err) {
      setError(extractApiError(err, 'Failed to record entry.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl font-semibold text-[#141311]">Income & Expenses</h1>
          <p className="mt-1 text-sm text-[#5F594F]">
            Every entry automatically posts balanced debit & credit journal lines to Cash, Bank, Expense, Revenue & GST accounts.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleScanReceipt} />
          <button
            type="button"
            disabled={scanning}
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-2 border border-[#7E6028] bg-white px-4 py-2.5 text-xs font-medium text-[#7E6028] hover:bg-[#FCF9F1] cursor-pointer disabled:opacity-50"
          >
            <ScanLine className="h-3.5 w-3.5" aria-hidden="true" />
            {scanning ? 'Scanning Receipt…' : 'Scan Receipt (AI OCR)'}
          </button>
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-2 bg-[#141311] px-4 py-2.5 text-xs font-medium text-[#FAF9F6] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Record Entry
          </button>
        </div>
      </div>

      {error && (
        <p className="border border-[#E6C5BE] bg-[#FDF5F3] px-4 py-3 text-xs text-[#8C3B2B]" role="alert">
          {error}
        </p>
      )}
      {ocrNote && (
        <p className="border border-[#E5D7B7] bg-[#FCF9F1] px-4 py-3 text-xs text-[#7E6028]">
          {ocrNote}
        </p>
      )}

      {/* Daily / Monthly / Yearly Summary Strip */}
      {summaries && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[
            { label: 'Today (IST)', data: summaries.daily },
            { label: 'This Month', data: summaries.monthly },
            { label: 'This Year', data: summaries.yearly },
          ].map((block) => (
            <div key={block.label} className="border border-[#E5DFD3] bg-white p-5">
              <p className="text-xs font-medium text-[#5F594F]">{block.label}</p>
              <div className="mt-2 flex items-baseline justify-between text-xs">
                <span className="text-[#8C3B2B]">Expense: <strong className="font-mono tabular-nums">{formatCurrency(block.data.expense, sym)}</strong></span>
                <span className="text-[#2D6242]">Income: <strong className="font-mono tabular-nums">{formatCurrency(block.data.income, sym)}</strong></span>
              </div>
            </div>
          ))}
        </div>
      )}

      {showForm && (
        <form onSubmit={handleSubmit} className="border border-[#E5DFD3] bg-white p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-[#E5DFD3] pb-3">
            <h2 className="font-editorial text-xl font-semibold">New Voucher</h2>
            <button type="button" onClick={() => setShowForm(false)} className="text-[#5F594F] cursor-pointer"><X className="h-4 w-4" /></button>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium">Entry Type</label>
              <select
                value={form.kind}
                onChange={(e) => {
                  const kind = e.target.value as 'expense' | 'income';
                  setForm({
                    ...form,
                    kind,
                    category: kind === 'expense' ? EXPENSE_CATEGORIES[0] : INCOME_CATEGORIES[0],
                  });
                }}
                className="mt-1 w-full border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-2 text-xs"
              >
                <option value="expense">Business Expense</option>
                <option value="income">Other Income</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium">Category</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="mt-1 w-full border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-2 text-xs"
              >
                {(form.kind === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES).map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium">Date</label>
              <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="mt-1 w-full border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-2 text-xs" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium">Description</label>
              <input required type="text" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Purpose of transaction" className="mt-1 w-full border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-2 text-xs" />
            </div>
            <div>
              <label className="block text-xs font-medium">{form.kind === 'expense' ? 'Vendor / Payee' : 'Source'}</label>
              <input required type="text" value={form.vendorOrSource} onChange={(e) => setForm({ ...form, vendorOrSource: e.target.value })} className="mt-1 w-full border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-2 text-xs" />
            </div>
            <div>
              <label className="block text-xs font-medium">Taxable Amount ({sym})</label>
              <input required type="number" step="0.01" min={1} value={form.amount} onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })} className="mt-1 w-full border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-2 text-xs font-mono" />
            </div>
            <div>
              <label className="block text-xs font-medium">GST Amount ({sym})</label>
              <input type="number" step="0.01" min={0} value={form.gstAmount} onChange={(e) => setForm({ ...form, gstAmount: Number(e.target.value) })} className="mt-1 w-full border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-2 text-xs font-mono" />
            </div>
            <div>
              <label className="block text-xs font-medium">Payment Mode</label>
              <select value={form.paymentMethod} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value as PaymentMethod })} className="mt-1 w-full border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-2 text-xs">
                <option value="Cash">Cash</option>
                <option value="Bank">Bank Transfer</option>
                <option value="UPI">UPI</option>
                <option value="Card">Card</option>
              </select>
            </div>
          </div>
          <div className="flex items-center justify-between border-t border-[#E5DFD3] pt-3">
            <p className="font-mono text-xs text-[#5F594F]">
              Total Posted: <strong className="text-[#141311]">{formatCurrency(form.amount + form.gstAmount, sym)}</strong>
            </p>
            <button type="submit" disabled={saving} className="bg-[#141311] px-5 py-2 text-xs font-medium text-[#FAF9F6] cursor-pointer">
              {saving ? 'Posting…' : 'Post Voucher & Journal Entry'}
            </button>
          </div>
        </form>
      )}

      <div className="border border-[#E5DFD3] bg-white overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#E5DFD3] bg-[#FAF9F6] text-[#5F594F]">
            <tr>
              <th className="px-6 py-3 font-medium">Voucher #</th>
              <th className="px-4 py-3 font-medium">Date</th>
              <th className="px-4 py-3 font-medium">Type</th>
              <th className="px-4 py-3 font-medium">Category & Details</th>
              <th className="px-4 py-3 font-medium">Mode</th>
              <th className="px-6 py-3 text-right font-medium">Total Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFEAE0]">
            {loading ? (
              <tr><td colSpan={6} className="px-6 py-10 text-center text-[#5F594F]">Loading vouchers…</td></tr>
            ) : (
              expenses.map((e) => (
                <tr key={e.id}>
                  <td className="px-6 py-3 font-mono font-medium">{e.voucherNumber}</td>
                  <td className="px-4 py-3 text-[#5F594F]">{formatDate(e.date)}</td>
                  <td className="px-4 py-3 uppercase text-[11px] font-medium">
                    <span className={e.kind === 'income' ? 'text-[#2D6242]' : 'text-[#8C3B2B]'}>{e.kind}</span>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-[#141311]">{e.category}</p>
                    <p className="text-[11px] text-[#8A8275]">{e.description} · {e.vendorOrSource}</p>
                  </td>
                  <td className="px-4 py-3 text-[#5F594F]">{e.paymentMethod}</td>
                  <td className="px-6 py-3 text-right font-mono font-medium tabular-nums">{formatCurrency(e.totalAmount, sym)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
