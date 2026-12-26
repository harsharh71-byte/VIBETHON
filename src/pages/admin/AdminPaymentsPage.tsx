import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Plus, Printer, X } from 'lucide-react';
import type { InvoiceRecord, PaymentMethod, PaymentRecord, PurchaseRecord } from '../../../shared/types.ts';
import { useStore } from '../../context/StoreContext.tsx';
import { api, extractApiError } from '../../services/api.ts';
import { formatCurrency, formatDate } from '../../utils/format.ts';

export function AdminPaymentsPage() {
  const { settings } = useStore();
  const sym = settings?.currencySymbol || '₹';

  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [dueInvoices, setDueInvoices] = useState<InvoiceRecord[]>([]);
  const [duePurchases, setDuePurchases] = useState<PurchaseRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [printReceipt, setPrintReceipt] = useState<PaymentRecord | null>(null);

  const [form, setForm] = useState({
    direction: 'receipt' as 'receipt' | 'payout',
    partyType: 'customer' as 'customer' | 'supplier' | 'other',
    partyId: '',
    partyName: '',
    referenceType: 'invoice' as 'invoice' | 'purchase' | 'advance' | 'general',
    referenceId: '',
    method: 'UPI' as PaymentMethod,
    amount: 0,
    transactionRef: '',
    notes: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get<{
        payments: PaymentRecord[];
        dueInvoices: InvoiceRecord[];
        duePurchases: PurchaseRecord[];
      }>('/payments');
      setPayments(res.data.payments);
      setDueInvoices(res.data.dueInvoices);
      setDuePurchases(res.data.duePurchases);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load payments.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const settleInvoice = (inv: InvoiceRecord) => {
    setForm({
      direction: 'receipt',
      partyType: 'customer',
      partyId: inv.customerId,
      partyName: inv.customerName,
      referenceType: 'invoice',
      referenceId: inv.id,
      method: 'UPI',
      amount: inv.balanceDue,
      transactionRef: '',
      notes: `Settlement against ${inv.invoiceNumber}`,
    });
    setShowForm(true);
  };

  const settlePurchase = (pur: PurchaseRecord) => {
    setForm({
      direction: 'payout',
      partyType: 'supplier',
      partyId: pur.supplierId,
      partyName: pur.supplierName,
      referenceType: 'purchase',
      referenceId: pur.id,
      method: 'Bank',
      amount: pur.balanceDue,
      transactionRef: '',
      notes: `Settlement against ${pur.purchaseNumber}`,
    });
    setShowForm(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const res = await api.post<{ payment: PaymentRecord }>('/payments', form);
      setShowForm(false);
      await loadData();
      setPrintReceipt(res.data.payment);
    } catch (err) {
      setError(extractApiError(err, 'Failed to record payment.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 print:hidden">
        <div>
          <h1 className="font-editorial text-3xl font-semibold text-[#141311]">Payments & Due Tracking</h1>
          <p className="mt-1 text-sm text-[#5F594F]">
            Record Cash, UPI, Card, Bank, and Advance settlements with automatic double-entry posting and receipts.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-2 bg-[#141311] px-4 py-2.5 text-xs font-medium text-[#FAF9F6] cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Record Receipt / Payout
        </button>
      </div>

      {error && (
        <p className="border border-[#E6C5BE] bg-[#FDF5F3] px-4 py-3 text-xs text-[#8C3B2B] print:hidden" role="alert">
          {error}
        </p>
      )}

      {/* Pending Dues Summary */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 print:hidden">
        <div className="border border-[#E5DFD3] bg-white">
          <div className="border-b border-[#E5DFD3] px-5 py-3">
            <h2 className="font-editorial text-lg font-semibold text-[#141311]">Customer Invoices Due</h2>
          </div>
          <div className="divide-y divide-[#EFEAE0]">
            {dueInvoices.length === 0 ? (
              <p className="p-5 text-xs text-[#5F594F]">All customer invoices are fully settled.</p>
            ) : (
              dueInvoices.map((inv) => (
                <div key={inv.id} className="flex items-center justify-between gap-4 px-5 py-3 text-xs">
                  <div>
                    <p className="font-medium text-[#141311]">{inv.customerName}</p>
                    <p className="font-mono text-[11px] text-[#8A8275]">{inv.invoiceNumber} · Due {formatCurrency(inv.balanceDue, sym)}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => settleInvoice(inv)}
                    className="border border-[#141311] px-3 py-1 text-[11px] font-medium text-[#141311] hover:bg-[#141311] hover:text-white cursor-pointer"
                  >
                    Receive Payment
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="border border-[#E5DFD3] bg-white">
          <div className="border-b border-[#E5DFD3] px-5 py-3">
            <h2 className="font-editorial text-lg font-semibold text-[#141311]">Supplier Bills Due</h2>
          </div>
          <div className="divide-y divide-[#EFEAE0]">
            {duePurchases.length === 0 ? (
              <p className="p-5 text-xs text-[#5F594F]">All supplier bills are fully settled.</p>
            ) : (
              duePurchases.map((pur) => (
                <div key={pur.id} className="flex items-center justify-between gap-4 px-5 py-3 text-xs">
                  <div>
                    <p className="font-medium text-[#141311]">{pur.supplierName}</p>
                    <p className="font-mono text-[11px] text-[#8A8275]">{pur.purchaseNumber} · Due {formatCurrency(pur.balanceDue, sym)}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => settlePurchase(pur)}
                    className="border border-[#141311] px-3 py-1 text-[11px] font-medium text-[#141311] hover:bg-[#141311] hover:text-white cursor-pointer"
                  >
                    Pay Supplier
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="border border-[#E5DFD3] bg-white p-6 space-y-4 print:hidden">
          <div className="flex items-center justify-between border-b border-[#E5DFD3] pb-3">
            <h2 className="font-editorial text-xl font-semibold">Record Payment</h2>
            <button type="button" onClick={() => setShowForm(false)} className="text-[#5F594F] cursor-pointer"><X className="h-4 w-4" /></button>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium">Direction</label>
              <select
                value={form.direction}
                onChange={(e) => {
                  const dir = e.target.value as 'receipt' | 'payout';
                  setForm({
                    ...form,
                    direction: dir,
                    partyType: dir === 'receipt' ? 'customer' : 'supplier',
                    referenceType: dir === 'receipt' ? 'advance' : 'general',
                    referenceId: '',
                  });
                }}
                className="mt-1 w-full border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-2 text-xs"
              >
                <option value="receipt">Money In (Receipt / Advance)</option>
                <option value="payout">Money Out (Supplier Payout)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium">Party Name</label>
              <input required type="text" value={form.partyName} onChange={(e) => setForm({ ...form, partyName: e.target.value })} className="mt-1 w-full border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-2 text-xs" />
            </div>
            <div>
              <label className="block text-xs font-medium">Payment Method</label>
              <select value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value as PaymentMethod })} className="mt-1 w-full border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-2 text-xs">
                <option value="UPI">UPI</option>
                <option value="Cash">Cash</option>
                <option value="Card">Card</option>
                <option value="Bank">Bank Transfer</option>
                <option value="Advance">Adjust Advance</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium">Amount ({sym})</label>
              <input required type="number" step="0.01" min={1} value={form.amount} onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })} className="mt-1 w-full border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-2 text-xs font-mono" />
            </div>
            <div>
              <label className="block text-xs font-medium">UTR / Reference</label>
              <input type="text" value={form.transactionRef} onChange={(e) => setForm({ ...form, transactionRef: e.target.value })} className="mt-1 w-full border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-2 text-xs" />
            </div>
            <div>
              <label className="block text-xs font-medium">Notes</label>
              <input type="text" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="mt-1 w-full border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-2 text-xs" />
            </div>
          </div>
          <div className="flex justify-end">
            <button type="submit" disabled={saving} className="bg-[#141311] px-5 py-2 text-xs font-medium text-[#FAF9F6] cursor-pointer">
              {saving ? 'Posting…' : 'Save & Generate Receipt'}
            </button>
          </div>
        </form>
      )}

      {/* Payment Ledger Table */}
      <div className="border border-[#E5DFD3] bg-white overflow-x-auto print:hidden">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#E5DFD3] bg-[#FAF9F6] text-[#5F594F]">
            <tr>
              <th className="px-6 py-3 font-medium">Receipt #</th>
              <th className="px-4 py-3 font-medium">Date</th>
              <th className="px-4 py-3 font-medium">Type</th>
              <th className="px-4 py-3 font-medium">Party</th>
              <th className="px-4 py-3 font-medium">Method / Ref</th>
              <th className="px-4 py-3 text-right font-medium">Amount</th>
              <th className="px-6 py-3 text-right font-medium">Print</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFEAE0]">
            {loading ? (
              <tr><td colSpan={7} className="px-6 py-10 text-center text-[#5F594F]">Loading payments…</td></tr>
            ) : (
              payments.map((p) => (
                <tr key={p.id}>
                  <td className="px-6 py-3 font-mono font-medium">{p.receiptNumber}</td>
                  <td className="px-4 py-3 text-[#5F594F]">{formatDate(p.paymentDate)}</td>
                  <td className="px-4 py-3 uppercase text-[11px] font-medium">
                    <span className={p.direction === 'receipt' ? 'text-[#2D6242]' : 'text-[#8C3B2B]'}>
                      {p.direction}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-[#141311]">{p.partyName}</p>
                    {p.referenceNumber && <p className="font-mono text-[10px] text-[#8A8275]">{p.referenceNumber}</p>}
                  </td>
                  <td className="px-4 py-3 text-[#5F594F]">{p.method} {p.transactionRef ? `· ${p.transactionRef}` : ''}</td>
                  <td className="px-4 py-3 text-right font-mono font-medium tabular-nums">{formatCurrency(p.amount, sym)}</td>
                  <td className="px-6 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => setPrintReceipt(p)}
                      className="inline-flex items-center gap-1 border border-[#D8D0C0] px-2.5 py-1 text-[11px] text-[#141311] cursor-pointer"
                    >
                      <Printer className="h-3 w-3" aria-hidden="true" />
                      Receipt
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {printReceipt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 print:static print:bg-white">
          <div className="w-full max-w-lg border border-[#E5DFD3] bg-white p-8 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E5DFD3] pb-3 print:hidden">
              <p className="text-xs font-medium">Payment Receipt</p>
              <div className="flex gap-2">
                <button type="button" onClick={() => window.print()} className="bg-[#141311] px-3 py-1.5 text-xs text-white cursor-pointer">Print</button>
                <button type="button" onClick={() => setPrintReceipt(null)} className="border border-[#D8D0C0] p-1.5 cursor-pointer"><X className="h-4 w-4" /></button>
              </div>
            </div>
            <div className="text-center border-b border-[#141311] pb-4">
              <h2 className="font-editorial text-2xl font-semibold">{settings?.legalName || 'AURELIA AI'}</h2>
              <p className="text-[11px] text-[#5F594F] uppercase tracking-widest mt-1">
                {printReceipt.direction === 'receipt' ? 'Payment Receipt Voucher' : 'Payment Payout Voucher'}
              </p>
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between"><span className="text-[#5F594F]">Voucher No.</span><span className="font-mono font-medium">{printReceipt.receiptNumber}</span></div>
              <div className="flex justify-between"><span className="text-[#5F594F]">Date</span><span>{formatDate(printReceipt.paymentDate)}</span></div>
              <div className="flex justify-between"><span className="text-[#5F594F]">Party</span><span className="font-medium">{printReceipt.partyName}</span></div>
              <div className="flex justify-between"><span className="text-[#5F594F]">Method</span><span>{printReceipt.method} {printReceipt.transactionRef ? `(${printReceipt.transactionRef})` : ''}</span></div>
              {printReceipt.referenceNumber && (
                <div className="flex justify-between"><span className="text-[#5F594F]">Against</span><span className="font-mono">{printReceipt.referenceNumber}</span></div>
              )}
              <div className="flex justify-between border-t border-[#141311] pt-3 text-base font-semibold">
                <span>Amount</span>
                <span className="font-mono">{formatCurrency(printReceipt.amount, sym)}</span>
              </div>
            </div>
            <div className="flex justify-between pt-8 text-[11px] text-[#5F594F]">
              <span>Received By</span>
              <span>Authorised Signatory</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
