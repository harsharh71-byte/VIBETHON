import { useCallback, useEffect, useState } from 'react';
import { jsPDF } from 'jspdf';
import { Download, FileText } from 'lucide-react';
import type { DashboardAnalytics, JewelleryCategory, MaterialType } from '../../../shared/types.ts';
import { useStore } from '../../context/StoreContext.tsx';
import { api, extractApiError, getAuthToken } from '../../services/api.ts';
import { formatCurrency, formatDateTime } from '../../utils/format.ts';

const CATEGORIES: JewelleryCategory[] = [
  'Rings',
  'Chains',
  'Necklaces',
  'Earrings',
  'Bangles',
  'Bracelets',
  'Pendants',
  'Mangalsutra',
  'Anklets',
  'Other',
];

export function AdminAnalyticsPage() {
  const { settings } = useStore();
  const [data, setData] = useState<DashboardAnalytics | null>(null);
  const [material, setMaterial] = useState<MaterialType | ''>('');
  const [category, setCategory] = useState<JewelleryCategory | ''>('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const symbol = settings?.currencySymbol || '₹';

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams();
      if (material) qs.set('material', material);
      if (category) qs.set('category', category);
      if (startDate) qs.set('startDate', startDate);
      if (endDate) qs.set('endDate', endDate);
      const res = await api.get<DashboardAnalytics>(`/analytics/dashboard?${qs.toString()}`);
      setData(res.data);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load analytics report.'));
    } finally {
      setLoading(false);
    }
  }, [material, category, startDate, endDate]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  const handleDownloadCsv = async () => {
    try {
      const token = getAuthToken();
      const res = await fetch('/api/analytics/export-csv', {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (!res.ok) throw new Error('Unable to export CSV.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'aurelia-inventory-report.csv';
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'CSV export failed.');
    }
  };

  const handleDownloadPdf = () => {
    if (!data) return;
    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.text('AURELIA AI — Inventory Analytics Report', 14, 20);
    doc.setFontSize(10);
    doc.setTextColor(90);
    doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 28);
    doc.setTextColor(20);

    let y = 40;
    doc.setFontSize(12);
    doc.text('Executive Summary', 14, y);
    y += 8;
    doc.setFontSize(10);
    doc.text(`Total Active Designs: ${data.summary.totalDesigns}`, 14, y);
    y += 6;
    doc.text(`Total Available Stock Units: ${data.summary.totalAvailableStock}`, 14, y);
    y += 6;
    doc.text(`Low Stock Designs: ${data.summary.lowStockCount}`, 14, y);
    y += 6;
    doc.text(`Out of Stock Designs: ${data.summary.outOfStockDesigns}`, 14, y);
    y += 6;
    doc.text(
      `Estimated Inventory Valuation: ${settings?.currencyCode || 'INR'} ${data.summary.estimatedInventoryValue.toLocaleString('en-IN')}`,
      14,
      y
    );

    y += 12;
    doc.setFontSize(12);
    doc.text('Material-wise Distribution', 14, y);
    y += 8;
    doc.setFontSize(10);
    for (const row of data.materialDistribution) {
      doc.text(
        `${row.material}: ${row.designs} designs | ${row.stockUnits} units | Est. ${row.estimatedValue.toLocaleString('en-IN')}`,
        14,
        y
      );
      y += 6;
    }

    y += 8;
    doc.setFontSize(12);
    doc.text('Low Stock Attention List', 14, y);
    y += 8;
    doc.setFontSize(10);
    if (data.lowStockItems.length === 0) {
      doc.text('No items currently at or below the low-stock threshold.', 14, y);
    } else {
      for (const item of data.lowStockItems.slice(0, 12)) {
        doc.text(`${item.designId} — ${item.name} (${item.material}): ${item.quantity} unit(s)`, 14, y);
        y += 6;
        if (y > 275) {
          doc.addPage();
          y = 20;
        }
      }
    }

    doc.save('aurelia-inventory-report.pdf');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5DFD3] pb-5">
        <div>
          <h1 className="font-editorial text-3xl font-semibold text-[#141311] sm:text-4xl">
            Analytics & Reports
          </h1>
          <p className="mt-1 text-xs text-[#5F594F]">
            Filter stock metrics, review movement history, and export CSV or PDF reports.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void handleDownloadCsv()}
            className="inline-flex items-center gap-2 border border-[#141311] bg-white px-4 py-2 text-xs font-medium text-[#141311] hover:bg-[#FAF9F6] cursor-pointer whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Download CSV</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={!data}
            className="inline-flex items-center gap-2 bg-[#141311] px-4 py-2 text-xs font-medium text-[#FAF9F6] hover:bg-[#2A2722] disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export PDF</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 border border-[#E5DFD3] bg-white p-4 sm:grid-cols-2 lg:grid-cols-4 text-sm">
        <div>
          <label htmlFor="an-mat" className="block text-xs text-[#5F594F]">Material</label>
          <select id="an-mat" value={material} onChange={(e) => setMaterial(e.target.value as MaterialType | '')} className="mt-1 w-full border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-1.5">
            <option value="">All materials</option>
            <option value="Gold">Gold</option>
            <option value="Silver">Silver</option>
            <option value="Platinum">Platinum</option>
            <option value="Diamond">Diamond</option>
          </select>
        </div>
        <div>
          <label htmlFor="an-cat" className="block text-xs text-[#5F594F]">Category</label>
          <select id="an-cat" value={category} onChange={(e) => setCategory(e.target.value as JewelleryCategory | '')} className="mt-1 w-full border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-1.5">
            <option value="">All categories</option>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="an-start" className="block text-xs text-[#5F594F]">Added From</label>
          <input id="an-start" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="mt-1 w-full border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-1.5" />
        </div>
        <div>
          <label htmlFor="an-end" className="block text-xs text-[#5F594F]">Added To</label>
          <input id="an-end" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="mt-1 w-full border border-[#D8D0C0] bg-[#FAF9F6] px-3 py-1.5" />
        </div>
      </div>

      {error && (
        <div className="border border-[#E6C5BE] bg-[#FDF5F3] px-4 py-3 text-xs text-[#8C3B2B]" role="alert">
          {error}
        </div>
      )}

      {loading && !data ? (
        <div className="py-12 text-center text-sm text-[#5F594F]">Computing report…</div>
      ) : data && (
        <>
          <section className="border border-[#E5DFD3] bg-white p-6">
            <h2 className="font-editorial text-2xl font-semibold text-[#141311]">Valuation by Material</h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm tabular-nums">
                <thead>
                  <tr className="border-b border-[#E5DFD3] text-xs text-[#5F594F]">
                    <th className="py-2 pr-4 font-medium">Material</th>
                    <th className="py-2 pr-4 font-medium text-right">Designs</th>
                    <th className="py-2 pr-4 font-medium text-right">Stock Units</th>
                    <th className="py-2 font-medium text-right">Estimated Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE5]">
                  {data.materialDistribution.map((row) => (
                    <tr key={row.material}>
                      <td className="py-2.5 pr-4 font-medium text-[#141311]">{row.material}</td>
                      <td className="py-2.5 pr-4 text-right font-mono">{row.designs}</td>
                      <td className="py-2.5 pr-4 text-right font-mono">{row.stockUnits}</td>
                      <td className="py-2.5 text-right font-mono text-[#141311]">
                        {formatCurrency(row.estimatedValue, symbol)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="border border-[#E5DFD3] bg-white p-6">
            <h2 className="font-editorial text-2xl font-semibold text-[#141311]">Recent Stock Movement History</h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm tabular-nums">
                <thead>
                  <tr className="border-b border-[#E5DFD3] text-xs text-[#5F594F]">
                    <th className="py-2 pr-4 font-medium">Timestamp</th>
                    <th className="py-2 pr-4 font-medium">Design ID</th>
                    <th className="py-2 pr-4 font-medium">Action</th>
                    <th className="py-2 pr-4 font-medium">Note</th>
                    <th className="py-2 font-medium text-right">By</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE5]">
                  {data.recentHistory.map((h) => (
                    <tr key={h.id}>
                      <td className="py-2.5 pr-4 text-xs text-[#5F594F] whitespace-nowrap">{formatDateTime(h.timestamp)}</td>
                      <td className="py-2.5 pr-4 font-mono text-xs text-[#7E6028]">{h.designId}</td>
                      <td className="py-2.5 pr-4 text-xs capitalize text-[#141311]">{h.action.replace('_', ' ')}</td>
                      <td className="py-2.5 pr-4 text-xs text-[#5F594F]">{h.note}</td>
                      <td className="py-2.5 text-right text-xs text-[#5F594F]">{h.performedBy}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
