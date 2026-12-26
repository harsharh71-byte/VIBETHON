import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Printer, Trash2, X } from 'lucide-react';
import type {
  BusinessSettings,
  CustomerRecord,
  GstSupplyType,
  InvoiceRecord,
  JewelleryItem,
  MakingChargeType,
  MaterialType,
  MetalRateRecord,
  PaymentMethod,
} from '../../../shared/types.ts';
import { useStore } from '../../context/StoreContext.tsx';
import { api, extractApiError } from '../../services/api.ts';
import { formatCurrency, formatDate } from '../../utils/format.ts';

interface DraftLine {
  jewelleryId: string;
  designId: string;
  name: string;
  hsnCode: string;
  material: MaterialType;
  purity: string;
  quantity: number;
  grossWeightGrams: number;
  stoneWeightGrams: number;
  ratePerGram: number;
  wastagePercentage: number;
  makingChargeType: MakingChargeType;
  makingChargeInput: number;
  stoneValue: number;
  discountAmount: number;
  gstRate: number;
}

const emptyLine = (gstRate: number, defaultRate: number): DraftLine => ({
  jewelleryId: '',
  designId: 'CUSTOM',
  name: '',
  hsnCode: '7113',
  material: 'Gold',
  purity: '22K',
  quantity: 1,
  grossWeightGrams: 10,
  stoneWeightGrams: 0,
  ratePerGram: defaultRate,
  wastagePercentage: 8,
  makingChargeType: 'per_gram',
  makingChargeInput: 550,
  stoneValue: 0,
  discountAmount: 0,
  gstRate,
});

function previewLine(line: DraftLine, supplyType: GstSupplyType) {
  const netWt = Math.max(0, line.grossWeightGrams - line.stoneWeightGrams);
  const metalVal = netWt * line.ratePerGram * line.quantity;
  const wastage = metalVal * (line.wastagePercentage / 100);
  const making =
    line.makingChargeType === 'per_gram'
      ? netWt * line.makingChargeInput * line.quantity
      : line.makingChargeType === 'percentage'
        ? metalVal * (line.makingChargeInput / 100)
        : line.makingChargeInput * line.quantity;
  const stone = line.stoneValue * line.quantity;
  const subtotal = metalVal + wastage + making + stone;
  const taxable = Math.max(0, subtotal - line.discountAmount);
  const cgst = supplyType === 'intra_state' ? taxable * (line.gstRate / 200) : 0;
  const sgst = supplyType === 'intra_state' ? taxable * (line.gstRate / 200) : 0;
  const igst = supplyType === 'inter_state' ? taxable * (line.gstRate / 100) : 0;
  return { netWt, metalVal, wastage, making, stone, taxable, cgst, sgst, igst, total: taxable + cgst + sgst + igst };
}

export function AdminBillingPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { settings } = useStore();
  const sym = settings?.currencySymbol || '₹';

  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [catalogue, setCatalogue] = useState<JewelleryItem[]>([]);
  const [rates, setRates] = useState<MetalRateRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [showBuilder, setShowBuilder] = useState(searchParams.get('new') === '1');
  const [customerId, setCustomerId] = useState('');
  const [supplyType, setSupplyType] = useState<GstSupplyType>('intra_state');
  const [lines, setLines] = useState<DraftLine[]>([]);
  const [extraDiscount, setExtraDiscount] = useState(0);
  const [initialPaymentAmount, setInitialPaymentAmount] = useState(0);
  const [initialPaymentMethod, setInitialPaymentMethod] = useState<PaymentMethod>('UPI');
  const [initialPaymentRef, setInitialPaymentRef] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const [printPayload, setPrintPayload] = useState<{
    invoice: InvoiceRecord;
    amountInWords: string;
    settings: BusinessSettings;
  } | null>(null);

  const defaultGoldRate = useMemo(() => {
    const r = rates.find((x) => x.material === 'Gold' && x.purity === '22K');
    return r?.ratePerUnit ?? 7200;
  }, [rates]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [invRes, custRes, itemRes, rateRes] = await Promise.all([
        api.get<{ invoices: InvoiceRecord[] }>('/billing/invoices'),
        api.get<{ customers: CustomerRecord[] }>('/customers'),
        api.get<{ items: JewelleryItem[] }>('/jewellery/admin/all'),
        api.get<{ rates: MetalRateRecord[] }>('/config/rates'),
      ]);
      setInvoices(invRes.data.invoices);
      setCustomers(custRes.data.customers);
      setCatalogue(itemRes.data.items.filter((i) => !i.isArchived && i.quantity > 0));
      setRates(rateRes.data.rates);
      if (custRes.data.customers.length > 0 && !customerId) {
        setCustomerId(custRes.data.customers[0].id);
      }
    } catch (err) {
      setError(extractApiError(err, 'Failed to load billing records.'));
    } finally {
      setLoading(false);
    }
  }, [customerId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (showBuilder && lines.length === 0) {
      setLines([emptyLine(settings?.taxPercentage ?? 3, defaultGoldRate)]);
    }
  }, [showBuilder, lines.length, settings?.taxPercentage, defaultGoldRate]);

  const openBuilder = () => {
    setLines([emptyLine(settings?.taxPercentage ?? 3, defaultGoldRate)]);
    setShowBuilder(true);
  };

  const handleSelectItem = (idx: number, jwlId: string) => {
    const item = catalogue.find((c) => c.id === jwlId);
    if (!item) {
      setLines((prev) => prev.map((l, i) => (i === idx ? { ...l, jewelleryId: '', designId: 'CUSTOM' } : l)));
      return;
    }
    const matchingRate = rates.find(
      (r) => r.material === item.material && r.purity.toLowerCase() === item.purity.toLowerCase()
    );
    setLines((prev) =>
      prev.map((l, i) =>
        i === idx
          ? {
              ...l,
              jewelleryId: item.id,
              designId: item.designId,
              name: item.name,
              hsnCode: item.hsnCode || '7113',
              material: item.material,
              purity: item.purity,
              grossWeightGrams: item.grossWeightGrams,
              stoneWeightGrams: item.stoneWeightGrams,
              ratePerGram: matchingRate?.ratePerUnit ?? defaultGoldRate,
              wastagePercentage: item.wastagePercentage,
              makingChargeType: item.makingChargeType,
              makingChargeInput: item.makingChargeValue,
              stoneValue: item.stoneValue,
            }
          : l
      )
    );
  };

  const draftTotals = useMemo(() => {
    const linePreviews = lines.map((l) => previewLine(l, supplyType));
    const taxableSum = linePreviews.reduce((s, p) => s + p.taxable, 0);
    const taxableAfterExtra = Math.max(0, taxableSum - extraDiscount);
    const ratio = taxableSum > 0 ? taxableAfterExtra / taxableSum : 1;
    const cgst = linePreviews.reduce((s, p) => s + p.cgst, 0) * ratio;
    const sgst = linePreviews.reduce((s, p) => s + p.sgst, 0) * ratio;
    const igst = linePreviews.reduce((s, p) => s + p.igst, 0) * ratio;
    const exact = taxableAfterExtra + cgst + sgst + igst;
    const grandTotal = Math.round(exact);
    return { taxable: taxableAfterExtra, cgst, sgst, igst, roundOff: grandTotal - exact, grandTotal };
  }, [lines, supplyType, extraDiscount]);

  const handleOpenPrint = async (invoiceId: string) => {
    try {
      const res = await api.get<{
        invoice: InvoiceRecord;
        amountInWords: string;
        settings: BusinessSettings;
      }>(`/billing/invoices/${invoiceId}`);
      setPrintPayload(res.data);
    } catch (err) {
      setError(extractApiError(err, 'Could not load printable invoice.'));
    }
  };

  const handleCreateInvoice = async (e: FormEvent) => {
    e.preventDefault();
    if (!customerId) {
      setError('Please select a customer.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const res = await api.post<{ invoice: InvoiceRecord; amountInWords: string }>('/billing/invoices', {
        customerId,
        supplyType,
        items: lines.map((l) => ({
          ...l,
          jewelleryId: l.jewelleryId || undefined,
          name: l.name.trim() || `${l.material} ${l.purity} Jewellery`,
        })),
        extraDiscount,
        initialPaymentAmount,
        initialPaymentMethod,
        initialPaymentRef,
        notes,
      });
      setShowBuilder(false);
      setSearchParams({});
      setExtraDiscount(0);
      setInitialPaymentAmount(0);
      setInitialPaymentRef('');
      setNotes('');
      setLines([]);
      await loadData();
      if (settings) {
        setPrintPayload({
          invoice: res.data.invoice,
          amountInWords: res.data.amountInWords,
          settings,
        });
      }
    } catch (err) {
      setError(extractApiError(err, 'Failed to generate GST invoice.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 print:hidden">
        <div>
          <h1 className="font-editorial text-3xl font-semibold text-[#141311]">GST Billing & Tax Invoices</h1>
          <p className="mt-1 text-sm text-[#5F594F]">
            Automatically deducts stock, posts CGST/SGST or IGST tax records, and creates balanced double-entry journals.
          </p>
        </div>
        <button
          type="button"
          onClick={openBuilder}
          className="inline-flex items-center gap-2 bg-[#141311] px-4 py-2.5 text-xs font-medium text-[#FAF9F6] hover:bg-[#2A2722] cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          New GST Invoice
        </button>
      </div>

      {error && (
        <p className="border border-[#E6C5BE] bg-[#FDF5F3] px-4 py-3 text-xs text-[#8C3B2B] print:hidden" role="alert">
          {error}
        </p>
      )}

      {/* Invoice Builder */}
      {showBuilder && (
        <form onSubmit={handleCreateInvoice} className="border border-[#E5DFD3] bg-white p-6 space-y-6 print:hidden">
          <div className="flex items-center justify-between border-b border-[#E5DFD3] pb-4">
            <h2 className="font-editorial text-2xl font-semibold text-[#141311]">Create GST Tax Invoice</h2>
            <button
              type="button"
              onClick={() => {
                setShowBuilder(false);
                setSearchParams({});
              }}
              className="p-1 text-[#5F594F] hover:text-[#141311] cursor-pointer"
              aria-label="Close invoice builder"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-[#141311]">Customer</label>
              <select
                required
                value={customerId}
                onChange={(e) => {
                  const id = e.target.value;
                  setCustomerId(id);
                  const selected = customers.find((c) => c.id === id);
                  if (selected && settings) {
                    const custState = selected.stateCode || settings.stateCode;
                    setSupplyType(custState === settings.stateCode ? 'intra_state' : 'inter_state');
                  }
                }}
                className="mt-1.5 w-full border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-2 text-xs text-[#141311]"
              >
                <option value="">Select customer…</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.phone || c.customerId})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#141311]">GST Supply Type</label>
              <select
                value={supplyType}
                onChange={(e) => setSupplyType(e.target.value as GstSupplyType)}
                className="mt-1.5 w-full border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-2 text-xs text-[#141311]"
              >
                <option value="intra_state">Intra-State (CGST + SGST)</option>
                <option value="inter_state">Inter-State (IGST)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#141311]">Invoice Note</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Hallmark ref, exchange note…"
                className="mt-1.5 w-full border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-2 text-xs text-[#141311]"
              />
            </div>
          </div>

          {/* Line Items */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium uppercase tracking-wider text-[#5F594F]">Jewellery Line Items</p>
              <button
                type="button"
                onClick={() => setLines((p) => [...p, emptyLine(settings?.taxPercentage ?? 3, defaultGoldRate)])}
                className="text-xs font-medium text-[#7E6028] hover:underline cursor-pointer"
              >
                + Add Line Item
              </button>
            </div>

            {lines.map((line, idx) => {
              const p = previewLine(line, supplyType);
              return (
                <div key={idx} className="border border-[#E5DFD3] bg-[#FAF9F6] p-4 space-y-3">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                    <div className="sm:col-span-4">
                      <label className="block text-[11px] text-[#5F594F]">Catalogue Item (optional)</label>
                      <select
                        value={line.jewelleryId}
                        onChange={(e) => handleSelectItem(idx, e.target.value)}
                        className="mt-1 w-full border border-[#D8D0C0] bg-white px-2.5 py-1.5 text-xs"
                      >
                        <option value="">Custom Entry…</option>
                        {catalogue.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.designId} — {c.name} (Stock: {c.quantity})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-4">
                      <label className="block text-[11px] text-[#5F594F]">Item Description</label>
                      <input
                        type="text"
                        required
                        value={line.name}
                        onChange={(e) =>
                          setLines((prev) => prev.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)))
                        }
                        placeholder="e.g. 22K Carved Gold Bangle"
                        className="mt-1 w-full border border-[#D8D0C0] bg-white px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] text-[#5F594F]">Purity</label>
                      <input
                        type="text"
                        value={line.purity}
                        onChange={(e) =>
                          setLines((prev) => prev.map((x, i) => (i === idx ? { ...x, purity: e.target.value } : x)))
                        }
                        className="mt-1 w-full border border-[#D8D0C0] bg-white px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div className="sm:col-span-2 flex items-end justify-between gap-2">
                      <div className="flex-1">
                        <label className="block text-[11px] text-[#5F594F]">Qty</label>
                        <input
                          type="number"
                          min={1}
                          value={line.quantity}
                          onChange={(e) =>
                            setLines((prev) =>
                              prev.map((x, i) => (i === idx ? { ...x, quantity: Math.max(1, Number(e.target.value)) } : x))
                            )
                          }
                          className="mt-1 w-full border border-[#D8D0C0] bg-white px-2.5 py-1.5 text-xs font-mono"
                        />
                      </div>
                      {lines.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                          className="mb-1 p-1.5 text-[#8C3B2B] hover:bg-white cursor-pointer"
                          aria-label="Remove item"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
                    <div>
                      <label className="block text-[11px] text-[#5F594F]">Gross Wt (g)</label>
                      <input
                        type="number"
                        step="0.001"
                        min={0.01}
                        value={line.grossWeightGrams}
                        onChange={(e) =>
                          setLines((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, grossWeightGrams: Number(e.target.value) } : x))
                          )
                        }
                        className="mt-1 w-full border border-[#D8D0C0] bg-white px-2.5 py-1.5 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#5F594F]">Stone Wt (g)</label>
                      <input
                        type="number"
                        step="0.001"
                        min={0}
                        value={line.stoneWeightGrams}
                        onChange={(e) =>
                          setLines((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, stoneWeightGrams: Number(e.target.value) } : x))
                          )
                        }
                        className="mt-1 w-full border border-[#D8D0C0] bg-white px-2.5 py-1.5 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#5F594F]">Rate / g ({sym})</label>
                      <input
                        type="number"
                        step="0.01"
                        min={1}
                        value={line.ratePerGram}
                        onChange={(e) =>
                          setLines((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, ratePerGram: Number(e.target.value) } : x))
                          )
                        }
                        className="mt-1 w-full border border-[#D8D0C0] bg-white px-2.5 py-1.5 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#5F594F]">Wastage (%)</label>
                      <input
                        type="number"
                        step="0.1"
                        min={0}
                        value={line.wastagePercentage}
                        onChange={(e) =>
                          setLines((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, wastagePercentage: Number(e.target.value) } : x))
                          )
                        }
                        className="mt-1 w-full border border-[#D8D0C0] bg-white px-2.5 py-1.5 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#5F594F]">Making ({line.makingChargeType === 'per_gram' ? `${sym}/g` : line.makingChargeType === 'percentage' ? '%' : sym})</label>
                      <input
                        type="number"
                        step="1"
                        min={0}
                        value={line.makingChargeInput}
                        onChange={(e) =>
                          setLines((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, makingChargeInput: Number(e.target.value) } : x))
                          )
                        }
                        className="mt-1 w-full border border-[#D8D0C0] bg-white px-2.5 py-1.5 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#5F594F]">GST (%)</label>
                      <input
                        type="number"
                        step="0.1"
                        min={0}
                        value={line.gstRate}
                        onChange={(e) =>
                          setLines((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, gstRate: Number(e.target.value) } : x))
                          )
                        }
                        className="mt-1 w-full border border-[#D8D0C0] bg-white px-2.5 py-1.5 text-xs font-mono"
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5DFD3] pt-2 text-[11px] text-[#5F594F]">
                    <span className="font-mono">
                      Net Gold: {p.netWt.toFixed(3)}g · Metal: {formatCurrency(p.metalVal, sym)} · Making: {formatCurrency(p.making, sym)} · Wastage: {formatCurrency(p.wastage, sym)}
                    </span>
                    <span className="font-mono font-medium text-[#141311]">
                      Line Total: {formatCurrency(p.total, sym)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Payment & Summary Footer */}
          <div className="grid grid-cols-1 gap-6 border-t border-[#E5DFD3] pt-5 lg:grid-cols-12">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-7">
              <div>
                <label className="block text-xs font-medium text-[#141311]">Extra Discount ({sym})</label>
                <input
                  type="number"
                  min={0}
                  value={extraDiscount}
                  onChange={(e) => setExtraDiscount(Math.max(0, Number(e.target.value)))}
                  className="mt-1 w-full border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-2 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#141311]">Amount Received Now ({sym})</label>
                <input
                  type="number"
                  min={0}
                  max={draftTotals.grandTotal}
                  value={initialPaymentAmount}
                  onChange={(e) => setInitialPaymentAmount(Math.max(0, Number(e.target.value)))}
                  className="mt-1 w-full border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-2 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#141311]">Payment Method</label>
                <select
                  value={initialPaymentMethod}
                  onChange={(e) => setInitialPaymentMethod(e.target.value as PaymentMethod)}
                  className="mt-1 w-full border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-2 text-xs"
                >
                  <option value="UPI">UPI</option>
                  <option value="Cash">Cash</option>
                  <option value="Card">Card</option>
                  <option value="Bank">Bank Transfer</option>
                  <option value="Advance">Adjust Advance</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#141311]">Payment Ref / UTR</label>
                <input
                  type="text"
                  value={initialPaymentRef}
                  onChange={(e) => setInitialPaymentRef(e.target.value)}
                  placeholder="Optional txn reference"
                  className="mt-1 w-full border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="border border-[#E5DFD3] bg-[#FAF9F6] p-4 space-y-1.5 text-xs lg:col-span-5">
              <div className="flex justify-between">
                <span className="text-[#5F594F]">Taxable Amount</span>
                <span className="font-mono tabular-nums">{formatCurrency(draftTotals.taxable, sym)}</span>
              </div>
              {supplyType === 'intra_state' ? (
                <>
                  <div className="flex justify-between">
                    <span className="text-[#5F594F]">CGST</span>
                    <span className="font-mono tabular-nums">{formatCurrency(draftTotals.cgst, sym)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#5F594F]">SGST</span>
                    <span className="font-mono tabular-nums">{formatCurrency(draftTotals.sgst, sym)}</span>
                  </div>
                </>
              ) : (
                <div className="flex justify-between">
                  <span className="text-[#5F594F]">IGST</span>
                  <span className="font-mono tabular-nums">{formatCurrency(draftTotals.igst, sym)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-[#5F594F]">Round Off</span>
                <span className="font-mono tabular-nums">{draftTotals.roundOff.toFixed(2)}</span>
              </div>
              <div className="flex justify-between border-t border-[#D8D0C0] pt-2 text-sm font-semibold text-[#141311]">
                <span>Grand Total</span>
                <span className="font-mono tabular-nums">{formatCurrency(draftTotals.grandTotal, sym)}</span>
              </div>
              <div className="flex justify-between text-[11px] text-[#7E6028]">
                <span>Balance Due</span>
                <span className="font-mono tabular-nums">
                  {formatCurrency(Math.max(0, draftTotals.grandTotal - initialPaymentAmount), sym)}
                </span>
              </div>
              <div className="pt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => setInitialPaymentAmount(draftTotals.grandTotal)}
                  className="border border-[#D8D0C0] bg-white px-3 py-2 text-[11px] font-medium text-[#141311] cursor-pointer"
                >
                  Mark Full Paid
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 bg-[#141311] px-4 py-2 text-xs font-medium text-[#FAF9F6] hover:bg-[#2A2722] disabled:opacity-50 cursor-pointer"
                >
                  {saving ? 'Posting Invoice…' : 'Generate GST Invoice'}
                </button>
              </div>
            </div>
          </div>
        </form>
      )}

      {/* Invoices Table */}
      <div className="border border-[#E5DFD3] bg-white print:hidden">
        <div className="border-b border-[#E5DFD3] px-6 py-4">
          <h2 className="font-editorial text-xl font-semibold text-[#141311]">Issued Invoices</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E5DFD3] bg-[#FAF9F6] text-[#5F594F]">
              <tr>
                <th className="px-6 py-3 font-medium">Invoice #</th>
                <th className="px-4 py-3 font-medium">Date</th>
                <th className="px-4 py-3 font-medium">Customer</th>
                <th className="px-4 py-3 font-medium">Supply</th>
                <th className="px-4 py-3 text-right font-medium">Taxable</th>
                <th className="px-4 py-3 text-right font-medium">GST</th>
                <th className="px-4 py-3 text-right font-medium">Grand Total</th>
                <th className="px-4 py-3 text-right font-medium">Due</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-6 py-3 text-right font-medium">Print</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFEAE0]">
              {loading ? (
                <tr>
                  <td colSpan={10} className="px-6 py-10 text-center text-[#5F594F]">
                    Loading invoices…
                  </td>
                </tr>
              ) : invoices.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-6 py-10 text-center text-[#5F594F]">
                    No invoices generated yet.
                  </td>
                </tr>
              ) : (
                invoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-[#FAF9F6]">
                    <td className="px-6 py-3 font-mono font-medium text-[#141311]">{inv.invoiceNumber}</td>
                    <td className="px-4 py-3 text-[#5F594F]">{formatDate(inv.invoiceDate)}</td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-[#141311]">{inv.customerName}</p>
                      <p className="text-[11px] text-[#8A8275]">{inv.customerPhone}</p>
                    </td>
                    <td className="px-4 py-3 text-[#5F594F]">
                      {inv.supplyType === 'intra_state' ? 'CGST+SGST' : 'IGST'}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">{formatCurrency(inv.taxableTotal, sym)}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">{formatCurrency(inv.gstTotal, sym)}</td>
                    <td className="px-4 py-3 text-right font-mono font-medium tabular-nums text-[#141311]">
                      {formatCurrency(inv.grandTotal, sym)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-[#8C3B2B]">
                      {inv.balanceDue > 0 ? formatCurrency(inv.balanceDue, sym) : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`text-[11px] font-medium uppercase tracking-wide ${
                          inv.paymentStatus === 'paid'
                            ? 'text-[#2D6242]'
                            : inv.paymentStatus === 'partial'
                              ? 'text-[#7E6028]'
                              : 'text-[#8C3B2B]'
                        }`}
                      >
                        {inv.paymentStatus}
                      </span>
                    </td>
                    <td className="px-6 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => void handleOpenPrint(inv.id)}
                        className="inline-flex items-center gap-1 border border-[#D8D0C0] bg-white px-2.5 py-1 text-[11px] font-medium text-[#141311] hover:border-[#141311] cursor-pointer"
                      >
                        <Printer className="h-3 w-3" aria-hidden="true" />
                        Invoice
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Printable Professional GST Tax Invoice Modal */}
      {printPayload && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4 print:static print:bg-white print:p-0">
          <div className="w-full max-w-4xl border border-[#E5DFD3] bg-white p-8 shadow-lg print:border-0 print:shadow-none">
            <div className="mb-6 flex items-center justify-between border-b border-[#E5DFD3] pb-4 print:hidden">
              <p className="text-sm font-medium text-[#141311]">GST Tax Invoice Preview</p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 bg-[#141311] px-4 py-2 text-xs font-medium text-[#FAF9F6] cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                  Print Tax Invoice
                </button>
                <button
                  type="button"
                  onClick={() => setPrintPayload(null)}
                  className="border border-[#D8D0C0] p-2 text-[#141311] cursor-pointer"
                  aria-label="Close invoice preview"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="space-y-6 text-xs text-[#141311]">
              <div className="flex flex-wrap justify-between gap-4 border-b border-[#141311] pb-4">
                <div>
                  <h2 className="font-editorial text-3xl font-semibold tracking-[0.08em]">
                    {printPayload.settings.legalName || printPayload.settings.storeName}
                  </h2>
                  <p className="mt-1 text-[#5F594F]">{printPayload.settings.showroomAddress}</p>
                  <p className="text-[#5F594F]">
                    Phone: {printPayload.settings.contactPhone} · Email: {printPayload.settings.contactEmail}
                  </p>
                  <p className="mt-1 font-mono font-medium">GSTIN: {printPayload.settings.gstin}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#7E6028]">TAX INVOICE</p>
                  <p className="mt-1 font-mono text-base font-semibold">{printPayload.invoice.invoiceNumber}</p>
                  <p className="text-[#5F594F]">Date: {formatDate(printPayload.invoice.invoiceDate)}</p>
                  <p className="text-[#5F594F]">
                    Place of Supply: {printPayload.invoice.customerState} ({printPayload.invoice.customerStateCode})
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 border border-[#E5DFD3] bg-[#FAF9F6] p-4">
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-[#8A8275]">Billed To</p>
                  <p className="mt-1 text-sm font-semibold">{printPayload.invoice.customerName}</p>
                  {printPayload.invoice.customerAddress && <p className="text-[#5F594F]">{printPayload.invoice.customerAddress}</p>}
                  <p className="text-[#5F594F]">Phone: {printPayload.invoice.customerPhone}</p>
                  {printPayload.invoice.customerGstin && (
                    <p className="font-mono text-[#141311]">GSTIN: {printPayload.invoice.customerGstin}</p>
                  )}
                </div>
                <div className="sm:text-right">
                  <p className="text-[10px] uppercase tracking-wider text-[#8A8275]">Bank & UPI Details</p>
                  <p className="mt-1 font-medium">{printPayload.settings.bankName}</p>
                  <p className="font-mono text-[#5F594F]">
                    A/C: {printPayload.settings.bankAccountNumber} · IFSC: {printPayload.settings.bankIfsc}
                  </p>
                  <p className="font-mono text-[#5F594F]">UPI: {printPayload.settings.upiId}</p>
                </div>
              </div>

              <table className="w-full border border-[#D8D0C0] text-left">
                <thead className="border-b border-[#D8D0C0] bg-[#FAF9F6]">
                  <tr>
                    <th className="p-2 font-medium">Description / Design</th>
                    <th className="p-2 font-medium">HSN</th>
                    <th className="p-2 text-right font-medium">Gross / Net</th>
                    <th className="p-2 text-right font-medium">Rate</th>
                    <th className="p-2 text-right font-medium">Making + Wast.</th>
                    <th className="p-2 text-right font-medium">Taxable</th>
                    <th className="p-2 text-right font-medium">Line Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5DFD3]">
                  {printPayload.invoice.items.map((item, idx) => (
                    <tr key={idx}>
                      <td className="p-2">
                        <p className="font-medium">{item.name}</p>
                        <p className="font-mono text-[10px] text-[#5F594F]">
                          {item.designId} · {item.material} {item.purity} · Qty {item.quantity}
                        </p>
                      </td>
                      <td className="p-2 font-mono">{item.hsnCode}</td>
                      <td className="p-2 text-right font-mono tabular-nums">
                        {item.grossWeightGrams.toFixed(3)}g / {item.netMetalWeightGrams.toFixed(3)}g
                      </td>
                      <td className="p-2 text-right font-mono tabular-nums">{formatCurrency(item.ratePerGram, sym)}</td>
                      <td className="p-2 text-right font-mono tabular-nums">
                        {formatCurrency(item.makingCharges + item.wastageCharge, sym)}
                      </td>
                      <td className="p-2 text-right font-mono tabular-nums">{formatCurrency(item.taxableAmount, sym)}</td>
                      <td className="p-2 text-right font-mono font-medium tabular-nums">
                        {formatCurrency(item.lineTotal, sym)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="grid grid-cols-1 gap-6 sm:grid-cols-12">
                <div className="space-y-2 sm:col-span-7">
                  <p className="text-[10px] uppercase tracking-wider text-[#8A8275]">Amount Chargeable (in words)</p>
                  <p className="font-medium text-[#141311]">{printPayload.amountInWords}</p>
                  {printPayload.invoice.notes && (
                    <p className="pt-2 text-[11px] text-[#5F594F]">Note: {printPayload.invoice.notes}</p>
                  )}
                  <p className="pt-4 text-[10px] leading-relaxed text-[#5F594F]">{printPayload.settings.invoiceTerms}</p>
                </div>
                <div className="space-y-1.5 border border-[#D8D0C0] bg-[#FAF9F6] p-4 sm:col-span-5">
                  <div className="flex justify-between">
                    <span>Taxable Value</span>
                    <span className="font-mono tabular-nums">{formatCurrency(printPayload.invoice.taxableTotal, sym)}</span>
                  </div>
                  {printPayload.invoice.supplyType === 'intra_state' ? (
                    <>
                      <div className="flex justify-between">
                        <span>CGST</span>
                        <span className="font-mono tabular-nums">{formatCurrency(printPayload.invoice.cgstTotal, sym)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>SGST</span>
                        <span className="font-mono tabular-nums">{formatCurrency(printPayload.invoice.sgstTotal, sym)}</span>
                      </div>
                    </>
                  ) : (
                    <div className="flex justify-between">
                      <span>IGST</span>
                      <span className="font-mono tabular-nums">{formatCurrency(printPayload.invoice.igstTotal, sym)}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span>Round Off</span>
                    <span className="font-mono tabular-nums">{printPayload.invoice.roundOff.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between border-t border-[#141311] pt-2 text-sm font-bold">
                    <span>Grand Total</span>
                    <span className="font-mono tabular-nums">{formatCurrency(printPayload.invoice.grandTotal, sym)}</span>
                  </div>
                  <div className="flex justify-between pt-1 text-[#2D6242]">
                    <span>Paid Amount</span>
                    <span className="font-mono tabular-nums">{formatCurrency(printPayload.invoice.paidAmount, sym)}</span>
                  </div>
                  <div className="flex justify-between text-[#8C3B2B]">
                    <span>Balance Due</span>
                    <span className="font-mono tabular-nums">{formatCurrency(printPayload.invoice.balanceDue, sym)}</span>
                  </div>
                </div>
              </div>

              <div className="flex justify-between border-t border-[#E5DFD3] pt-10 text-[11px] text-[#5F594F]">
                <p>Customer Signature</p>
                <p>For {printPayload.settings.legalName || printPayload.settings.storeName} (Authorised Signatory)</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
