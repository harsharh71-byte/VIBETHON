import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Plus, X } from 'lucide-react';
import type {
  GstSupplyType,
  JewelleryItem,
  MaterialType,
  PaymentMethod,
  PurchaseRecord,
  SupplierRecord,
} from '../../../shared/types.ts';
import { useStore } from '../../context/StoreContext.tsx';
import { api, extractApiError } from '../../services/api.ts';
import { formatCurrency, formatDate } from '../../utils/format.ts';

export function AdminPurchasesPage() {
  const { settings } = useStore();
  const sym = settings?.currencySymbol || '₹';

  const [purchases, setPurchases] = useState<PurchaseRecord[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierRecord[]>([]);
  const [jewellery, setJewellery] = useState<JewelleryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    supplierId: '',
    supplierInvoiceRef: '',
    supplyType: 'intra_state' as GstSupplyType,
    description: '',
    material: 'Gold' as MaterialType,
    purity: '22K',
    weightGrams: 10,
    ratePerGram: 6950,
    gstRate: settings?.taxPercentage ?? 3,
    linkedJewelleryId: '',
    linkedQuantityAdded: 0,
    paidAmount: 0,
    paymentMethod: 'Bank' as PaymentMethod,
    paymentRef: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [purRes, supRes, jwlRes] = await Promise.all([
        api.get<{ purchases: PurchaseRecord[] }>('/purchases'),
        api.get<{ suppliers: SupplierRecord[] }>('/suppliers'),
        api.get<{ items: JewelleryItem[] }>('/jewellery/admin/all'),
      ]);
      setPurchases(purRes.data.purchases);
      setSuppliers(supRes.data.suppliers);
      setJewellery(jwlRes.data.items.filter((i) => !i.isArchived));
      if (supRes.data.suppliers.length > 0 && !form.supplierId) {
        setForm((prev) => ({ ...prev, supplierId: supRes.data.suppliers[0].id }));
      }
    } catch (err) {
      setError(extractApiError(err, 'Failed to load purchase records.'));
    } finally {
      setLoading(false);
    }
  }, [form.supplierId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const taxable = form.weightGrams * form.ratePerGram;
  const gstAmt = taxable * (form.gstRate / 100);
  const totalAmt = taxable + gstAmt;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api.post('/purchases', form);
      setShowForm(false);
      setForm((prev) => ({
        ...prev,
        supplierInvoiceRef: '',
        description: '',
        weightGrams: 10,
        linkedJewelleryId: '',
        linkedQuantityAdded: 0,
        paidAmount: 0,
        paymentRef: '',
      }));
      await loadData();
    } catch (err) {
      setError(extractApiError(err, 'Failed to record purchase.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl font-semibold text-[#141311]">Bullion & Stock Purchases</h1>
          <p className="mt-1 text-sm text-[#5F594F]">
            Records supplier bills with Input GST tax credit, optional stock increment, and balanced journal entries.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-2 bg-[#141311] px-4 py-2.5 text-xs font-medium text-[#FAF9F6] cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Record Purchase
        </button>
      </div>

      {error && (
        <p className="border border-[#E6C5BE] bg-[#FDF5F3] px-4 py-3 text-xs text-[#8C3B2B]" role="alert">
          {error}
        </p>
      )}

      {showForm && (
        <form onSubmit={handleSubmit} className="border border-[#E5DFD3] bg-white p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-[#E5DFD3] pb-3">
            <h2 className="font-editorial text-xl font-semibold text-[#141311]">New Purchase Voucher</h2>
            <button type="button" onClick={() => setShowForm(false)} className="text-[#5F594F] cursor-pointer">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium">Supplier</label>
              <select
                required
                value={form.supplierId}
                onChange={(e) => setForm({ ...form, supplierId: e.target.value })}
                className="mt-1 w-full border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-2 text-xs"
              >
                <option value="">Select supplier…</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium">Supplier Bill Ref</label>
              <input
                type="text"
                value={form.supplierInvoiceRef}
                onChange={(e) => setForm({ ...form, supplierInvoiceRef: e.target.value })}
                placeholder="e.g. ZBR-9012"
                className="mt-1 w-full border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium">Supply Type</label>
              <select
                value={form.supplyType}
                onChange={(e) => setForm({ ...form, supplyType: e.target.value as GstSupplyType })}
                className="mt-1 w-full border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-2 text-xs"
              >
                <option value="intra_state">Intra-State (Input CGST+SGST)</option>
                <option value="inter_state">Inter-State (Input IGST)</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium">Description</label>
              <input
                type="text"
                required
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="22K Gold Bullion Bar / Finished Stock Lot"
                className="mt-1 w-full border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium">Material / Purity</label>
              <div className="mt-1 flex gap-2">
                <select
                  value={form.material}
                  onChange={(e) => setForm({ ...form, material: e.target.value as MaterialType })}
                  className="w-1/2 border border-[#D8D0C0] bg-[#FAF9F6] px-2 py-2 text-xs"
                >
                  <option value="Gold">Gold</option>
                  <option value="Silver">Silver</option>
                  <option value="Platinum">Platinum</option>
                  <option value="Diamond">Diamond</option>
                </select>
                <input
                  type="text"
                  value={form.purity}
                  onChange={(e) => setForm({ ...form, purity: e.target.value })}
                  className="w-1/2 border border-[#D8D0C0] bg-[#FAF9F6] px-2 py-2 text-xs"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium">Weight (g / ct)</label>
              <input
                type="number"
                step="0.001"
                min={0.01}
                value={form.weightGrams}
                onChange={(e) => setForm({ ...form, weightGrams: Number(e.target.value) })}
                className="mt-1 w-full border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-2 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium">Rate / Unit ({sym})</label>
              <input
                type="number"
                step="0.01"
                min={1}
                value={form.ratePerGram}
                onChange={(e) => setForm({ ...form, ratePerGram: Number(e.target.value) })}
                className="mt-1 w-full border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-2 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium">GST Rate (%)</label>
              <input
                type="number"
                step="0.1"
                min={0}
                value={form.gstRate}
                onChange={(e) => setForm({ ...form, gstRate: Number(e.target.value) })}
                className="mt-1 w-full border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-2 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium">Link Inventory Design (Optional)</label>
              <select
                value={form.linkedJewelleryId}
                onChange={(e) => setForm({ ...form, linkedJewelleryId: e.target.value })}
                className="mt-1 w-full border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-2 text-xs"
              >
                <option value="">Raw bullion (no design link)</option>
                {jewellery.map((j) => (
                  <option key={j.id} value={j.id}>{j.designId} — {j.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium">Stock Qty Added</label>
              <input
                type="number"
                min={0}
                value={form.linkedQuantityAdded}
                onChange={(e) => setForm({ ...form, linkedQuantityAdded: Number(e.target.value) })}
                className="mt-1 w-full border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-2 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium">Paid Now ({sym}) / Method</label>
              <div className="mt-1 flex gap-2">
                <input
                  type="number"
                  min={0}
                  value={form.paidAmount}
                  onChange={(e) => setForm({ ...form, paidAmount: Number(e.target.value) })}
                  className="w-1/2 border border-[#D8D0C0] bg-[#FAF9F6] px-2 py-2 text-xs font-mono"
                />
                <select
                  value={form.paymentMethod}
                  onChange={(e) => setForm({ ...form, paymentMethod: e.target.value as PaymentMethod })}
                  className="w-1/2 border border-[#D8D0C0] bg-[#FAF9F6] px-2 py-2 text-xs"
                >
                  <option value="Bank">Bank</option>
                  <option value="Cash">Cash</option>
                  <option value="UPI">UPI</option>
                  <option value="Card">Card</option>
                </select>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#E5DFD3] pt-4 text-xs">
            <p className="font-mono text-[#5F594F]">
              Taxable: {formatCurrency(taxable, sym)} · GST ({form.gstRate}%): {formatCurrency(gstAmt, sym)} · Total:{' '}
              <span className="font-semibold text-[#141311]">{formatCurrency(totalAmt, sym)}</span>
            </p>
            <button
              type="submit"
              disabled={saving}
              className="bg-[#141311] px-5 py-2 text-xs font-medium text-[#FAF9F6] disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Saving…' : 'Save Purchase & Post Ledger'}
            </button>
          </div>
        </form>
      )}

      <div className="border border-[#E5DFD3] bg-white overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#E5DFD3] bg-[#FAF9F6] text-[#5F594F]">
            <tr>
              <th className="px-6 py-3 font-medium">Purchase #</th>
              <th className="px-4 py-3 font-medium">Date</th>
              <th className="px-4 py-3 font-medium">Supplier</th>
              <th className="px-4 py-3 font-medium">Item / Purity</th>
              <th className="px-4 py-3 text-right font-medium">Weight</th>
              <th className="px-4 py-3 text-right font-medium">Total</th>
              <th className="px-4 py-3 text-right font-medium">Balance Due</th>
              <th className="px-6 py-3 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFEAE0]">
            {loading ? (
              <tr><td colSpan={8} className="px-6 py-10 text-center text-[#5F594F]">Loading purchases…</td></tr>
            ) : purchases.length === 0 ? (
              <tr><td colSpan={8} className="px-6 py-10 text-center text-[#5F594F]">No purchases recorded yet.</td></tr>
            ) : (
              purchases.map((p) => (
                <tr key={p.id}>
                  <td className="px-6 py-3 font-mono font-medium">{p.purchaseNumber}</td>
                  <td className="px-4 py-3 text-[#5F594F]">{formatDate(p.purchaseDate)}</td>
                  <td className="px-4 py-3">{p.supplierName}</td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-[#141311]">{p.description}</p>
                    <p className="text-[11px] text-[#8A8275]">{p.material} · {p.purity}</p>
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">{p.weightGrams.toFixed(3)}g</td>
                  <td className="px-4 py-3 text-right font-mono font-medium tabular-nums">{formatCurrency(p.totalAmount, sym)}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-[#8C3B2B]">
                    {p.balanceDue > 0 ? formatCurrency(p.balanceDue, sym) : '—'}
                  </td>
                  <td className="px-6 py-3 uppercase text-[11px] font-medium text-[#7E6028]">{p.paymentStatus}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
