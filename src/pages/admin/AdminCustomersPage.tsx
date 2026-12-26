import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { BookOpen, Plus, X } from 'lucide-react';
import type { CustomerRecord } from '../../../shared/types.ts';
import { useStore } from '../../context/StoreContext.tsx';
import { api, extractApiError } from '../../services/api.ts';
import { formatCurrency, formatDate } from '../../utils/format.ts';

interface EnrichedCustomer extends CustomerRecord {
  totalBilled?: number;
  totalPaid?: number;
  outstandingBalance?: number;
  invoiceCount?: number;
}

interface LedgerRow {
  date: string;
  documentNumber: string;
  kind: string;
  description: string;
  debit: number;
  credit: number;
  balance: number;
}

export function AdminCustomersPage() {
  const { settings } = useStore();
  const sym = settings?.currencySymbol || '₹';

  const [customers, setCustomers] = useState<EnrichedCustomer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<EnrichedCustomer | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: '',
    phone: '',
    email: '',
    address: '',
    gstin: '',
    stateName: 'Maharashtra',
    stateCode: '27',
  });

  const [ledgerData, setLedgerData] = useState<{
    customer: CustomerRecord;
    rows: LedgerRow[];
    totalBilled: number;
    totalPaid: number;
    closingBalance: number;
  } | null>(null);

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get<{ customers: EnrichedCustomer[] }>('/customers');
      setCustomers(res.data.customers);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load customers.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCustomers();
  }, [loadCustomers]);

  const openAdd = () => {
    setEditing(null);
    setForm({ name: '', phone: '', email: '', address: '', gstin: '', stateName: 'Maharashtra', stateCode: '27' });
    setShowForm(true);
  };

  const openEdit = (c: EnrichedCustomer) => {
    setEditing(c);
    setForm({
      name: c.name,
      phone: c.phone,
      email: c.email || '',
      address: c.address || '',
      gstin: c.gstin || '',
      stateName: c.stateName || 'Maharashtra',
      stateCode: c.stateCode || '27',
    });
    setShowForm(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (editing) {
        await api.put(`/customers/${editing.id}`, form);
      } else {
        await api.post('/customers', form);
      }
      setShowForm(false);
      await loadCustomers();
    } catch (err) {
      setError(extractApiError(err, 'Failed to save customer.'));
    } finally {
      setSaving(false);
    }
  };

  const openLedger = async (id: string) => {
    try {
      const res = await api.get(`/customers/${id}/ledger`);
      setLedgerData(res.data);
    } catch (err) {
      setError(extractApiError(err, 'Could not load customer ledger.'));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl font-semibold text-[#141311]">Customers & Ledgers</h1>
          <p className="mt-1 text-sm text-[#5F594F]">
            Manage customer profiles, GSTIN details, purchase history, and outstanding receivables.
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-2 bg-[#141311] px-4 py-2.5 text-xs font-medium text-[#FAF9F6] cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Add Customer
        </button>
      </div>

      {error && (
        <p className="border border-[#E6C5BE] bg-[#FDF5F3] px-4 py-3 text-xs text-[#8C3B2B]" role="alert">
          {error}
        </p>
      )}

      {showForm && (
        <form onSubmit={handleSave} className="border border-[#E5DFD3] bg-white p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-[#E5DFD3] pb-3">
            <h2 className="font-editorial text-xl font-semibold">{editing ? 'Edit Customer' : 'Add Customer'}</h2>
            <button type="button" onClick={() => setShowForm(false)} className="text-[#5F594F] cursor-pointer">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium">Full Name</label>
              <input required type="text" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1 w-full border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-2 text-xs" />
            </div>
            <div>
              <label className="block text-xs font-medium">Phone</label>
              <input required type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="mt-1 w-full border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-2 text-xs" />
            </div>
            <div>
              <label className="block text-xs font-medium">Email</label>
              <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="mt-1 w-full border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-2 text-xs" />
            </div>
            <div>
              <label className="block text-xs font-medium">GSTIN (optional)</label>
              <input type="text" value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })} className="mt-1 w-full border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-2 text-xs font-mono" />
            </div>
            <div>
              <label className="block text-xs font-medium">State & Code</label>
              <div className="mt-1 flex gap-2">
                <input type="text" value={form.stateName} onChange={(e) => setForm({ ...form, stateName: e.target.value })} className="w-2/3 border border-[#D8D0C0] bg-[#FAF9F6] px-2 py-2 text-xs" />
                <input type="text" value={form.stateCode} onChange={(e) => setForm({ ...form, stateCode: e.target.value })} className="w-1/3 border border-[#D8D0C0] bg-[#FAF9F6] px-2 py-2 text-xs font-mono" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium">Address</label>
              <input type="text" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="mt-1 w-full border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-2 text-xs" />
            </div>
          </div>
          <div className="flex justify-end">
            <button type="submit" disabled={saving} className="bg-[#141311] px-5 py-2 text-xs font-medium text-[#FAF9F6] cursor-pointer">
              {saving ? 'Saving…' : 'Save Customer'}
            </button>
          </div>
        </form>
      )}

      <div className="border border-[#E5DFD3] bg-white overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#E5DFD3] bg-[#FAF9F6] text-[#5F594F]">
            <tr>
              <th className="px-6 py-3 font-medium">Customer ID</th>
              <th className="px-4 py-3 font-medium">Name / Contact</th>
              <th className="px-4 py-3 font-medium">State</th>
              <th className="px-4 py-3 text-right font-medium">Total Billed</th>
              <th className="px-4 py-3 text-right font-medium">Paid</th>
              <th className="px-4 py-3 text-right font-medium">Outstanding Due</th>
              <th className="px-6 py-3 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFEAE0]">
            {loading ? (
              <tr><td colSpan={7} className="px-6 py-10 text-center text-[#5F594F]">Loading customers…</td></tr>
            ) : customers.length === 0 ? (
              <tr><td colSpan={7} className="px-6 py-10 text-center text-[#5F594F]">No customers found.</td></tr>
            ) : (
              customers.map((c) => (
                <tr key={c.id} className="hover:bg-[#FAF9F6]">
                  <td className="px-6 py-3 font-mono font-medium">{c.customerId}</td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-[#141311]">{c.name}</p>
                    <p className="text-[11px] text-[#8A8275]">{c.phone} {c.email ? `· ${c.email}` : ''}</p>
                  </td>
                  <td className="px-4 py-3 text-[#5F594F]">{c.stateName || 'Maharashtra'}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">{formatCurrency(c.totalBilled ?? 0, sym)}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-[#2D6242]">{formatCurrency(c.totalPaid ?? 0, sym)}</td>
                  <td className="px-4 py-3 text-right font-mono font-medium tabular-nums text-[#8C3B2B]">
                    {(c.outstandingBalance ?? 0) > 0 ? formatCurrency(c.outstandingBalance ?? 0, sym) : '—'}
                  </td>
                  <td className="px-6 py-3 text-right space-x-2 whitespace-nowrap">
                    <button type="button" onClick={() => openEdit(c)} className="border border-[#D8D0C0] px-2.5 py-1 text-[11px] text-[#141311] cursor-pointer">
                      Edit
                    </button>
                    <button type="button" onClick={() => void openLedger(c.id)} className="inline-flex items-center gap-1 bg-[#141311] px-2.5 py-1 text-[11px] text-[#FAF9F6] cursor-pointer">
                      <BookOpen className="h-3 w-3" aria-hidden="true" />
                      Ledger
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Slide-over Customer Ledger Drawer */}
      {ledgerData && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40">
          <div className="flex h-full w-full max-w-2xl flex-col bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-[#E5DFD3] px-6 py-4">
              <div>
                <h2 className="font-editorial text-2xl font-semibold text-[#141311]">Customer Ledger</h2>
                <p className="text-xs text-[#5F594F]">
                  {ledgerData.customer.name} · {ledgerData.customer.customerId}
                </p>
              </div>
              <button type="button" onClick={() => setLedgerData(null)} className="p-1 text-[#5F594F] cursor-pointer" aria-label="Close ledger">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-3 border-b border-[#E5DFD3] bg-[#FAF9F6] px-6 py-4 text-xs">
              <div>
                <p className="text-[#8A8275]">Total Billed</p>
                <p className="mt-1 font-mono text-sm font-semibold">{formatCurrency(ledgerData.totalBilled, sym)}</p>
              </div>
              <div>
                <p className="text-[#8A8275]">Total Paid</p>
                <p className="mt-1 font-mono text-sm font-semibold text-[#2D6242]">{formatCurrency(ledgerData.totalPaid, sym)}</p>
              </div>
              <div>
                <p className="text-[#8A8275]">Closing Balance</p>
                <p className="mt-1 font-mono text-sm font-semibold text-[#8C3B2B]">{formatCurrency(ledgerData.closingBalance, sym)}</p>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-6">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E5DFD3] text-[#5F594F]">
                  <tr>
                    <th className="py-2 font-medium">Date</th>
                    <th className="py-2 font-medium">Ref</th>
                    <th className="py-2 font-medium">Description</th>
                    <th className="py-2 text-right font-medium">Debit</th>
                    <th className="py-2 text-right font-medium">Credit</th>
                    <th className="py-2 text-right font-medium">Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEAE0]">
                  {ledgerData.rows.length === 0 ? (
                    <tr><td colSpan={6} className="py-8 text-center text-[#5F594F]">No ledger transactions yet.</td></tr>
                  ) : (
                    ledgerData.rows.map((r, i) => (
                      <tr key={i}>
                        <td className="py-2.5 text-[#5F594F]">{formatDate(r.date)}</td>
                        <td className="py-2.5 font-mono">{r.documentNumber}</td>
                        <td className="py-2.5">{r.description}</td>
                        <td className="py-2.5 text-right font-mono tabular-nums">{r.debit > 0 ? formatCurrency(r.debit, sym) : '—'}</td>
                        <td className="py-2.5 text-right font-mono tabular-nums text-[#2D6242]">{r.credit > 0 ? formatCurrency(r.credit, sym) : '—'}</td>
                        <td className="py-2.5 text-right font-mono font-medium tabular-nums">{formatCurrency(r.balance, sym)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
