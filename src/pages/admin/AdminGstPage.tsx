import { useCallback, useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import type { GstRecord } from '../../../shared/types.ts';
import { useStore } from '../../context/StoreContext.tsx';
import { api, extractApiError } from '../../services/api.ts';
import { formatCurrency, formatDate } from '../../utils/format.ts';

interface GstSummary {
  outputTaxable: number;
  outputCgst: number;
  outputSgst: number;
  outputIgst: number;
  outputTotalTax: number;
  inputTaxable: number;
  inputCgst: number;
  inputSgst: number;
  inputIgst: number;
  inputTotalTax: number;
  netPayableCgst: number;
  netPayableSgst: number;
  netPayableIgst: number;
  netPayableTotal: number;
}

export function AdminGstPage() {
  const { settings } = useStore();
  const sym = settings?.currencySymbol || '₹';

  const [summary, setSummary] = useState<GstSummary | null>(null);
  const [records, setRecords] = useState<GstRecord[]>([]);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params: Record<string, string> = {};
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;
      const res = await api.get<{ summary: GstSummary; records: GstRecord[] }>('/accounting/gst-report', { params });
      setSummary(res.data.summary);
      setRecords(res.data.records);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load GST report.'));
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  const handleExport = async () => {
    try {
      const params: Record<string, string> = {};
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;
      const res = await api.get('/accounting/gst-export', { params, responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'aurelia-gst-report.csv';
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(extractApiError(err, 'Failed to export GST Excel CSV.'));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl font-semibold text-[#141311]">GST Tax Management</h1>
          <p className="mt-1 text-sm text-[#5F594F]">
            Output tax collected on sales, Input Tax Credit (ITC) on purchases, and net CGST/SGST/IGST payable.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="border border-[#D8D0C0] bg-white px-3 py-2 text-xs" />
          <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="border border-[#D8D0C0] bg-white px-3 py-2 text-xs" />
          <button
            type="button"
            onClick={() => void handleExport()}
            className="inline-flex items-center gap-2 bg-[#141311] px-4 py-2 text-xs font-medium text-[#FAF9F6] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export Excel CSV
          </button>
        </div>
      </div>

      {error && (
        <p className="border border-[#E6C5BE] bg-[#FDF5F3] px-4 py-3 text-xs text-[#8C3B2B]" role="alert">{error}</p>
      )}

      {summary && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="border border-[#E5DFD3] bg-white p-5 space-y-2 text-xs">
            <p className="font-medium text-[#5F594F]">Output GST (Sales)</p>
            <p className="font-mono text-2xl font-medium tabular-nums text-[#141311]">{formatCurrency(summary.outputTotalTax, sym)}</p>
            <p className="text-[11px] text-[#8A8275] font-mono">
              CGST {formatCurrency(summary.outputCgst, sym)} · SGST {formatCurrency(summary.outputSgst, sym)} · IGST {formatCurrency(summary.outputIgst, sym)}
            </p>
          </div>
          <div className="border border-[#E5DFD3] bg-white p-5 space-y-2 text-xs">
            <p className="font-medium text-[#5F594F]">Input GST Credit (Purchases)</p>
            <p className="font-mono text-2xl font-medium tabular-nums text-[#2D6242]">{formatCurrency(summary.inputTotalTax, sym)}</p>
            <p className="text-[11px] text-[#8A8275] font-mono">
              CGST {formatCurrency(summary.inputCgst, sym)} · SGST {formatCurrency(summary.inputSgst, sym)} · IGST {formatCurrency(summary.inputIgst, sym)}
            </p>
          </div>
          <div className="border border-[#E5DFD3] bg-[#141311] p-5 text-[#FAF9F6] space-y-2 text-xs">
            <p className="font-medium text-[#C8A860]">Net GST Liability / (Credit)</p>
            <p className="font-mono text-2xl font-medium tabular-nums">{formatCurrency(summary.netPayableTotal, sym)}</p>
            <p className="text-[11px] text-[#CFC8BB] font-mono">
              CGST {formatCurrency(summary.netPayableCgst, sym)} · SGST {formatCurrency(summary.netPayableSgst, sym)}
            </p>
          </div>
        </div>
      )}

      <div className="border border-[#E5DFD3] bg-white overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#E5DFD3] bg-[#FAF9F6] text-[#5F594F]">
            <tr>
              <th className="px-6 py-3 font-medium">Date</th>
              <th className="px-4 py-3 font-medium">Document #</th>
              <th className="px-4 py-3 font-medium">Type</th>
              <th className="px-4 py-3 font-medium">Party & GSTIN</th>
              <th className="px-4 py-3 font-medium">HSN</th>
              <th className="px-4 py-3 text-right font-medium">Taxable</th>
              <th className="px-4 py-3 text-right font-medium">CGST</th>
              <th className="px-4 py-3 text-right font-medium">SGST</th>
              <th className="px-4 py-3 text-right font-medium">IGST</th>
              <th className="px-6 py-3 text-right font-medium">Total Tax</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFEAE0]">
            {loading ? (
              <tr><td colSpan={10} className="px-6 py-10 text-center text-[#5F594F]">Loading GST register…</td></tr>
            ) : records.length === 0 ? (
              <tr><td colSpan={10} className="px-6 py-10 text-center text-[#5F594F]">No GST entries in selected range.</td></tr>
            ) : (
              records.map((r) => (
                <tr key={r.id}>
                  <td className="px-6 py-3 text-[#5F594F]">{formatDate(r.date)}</td>
                  <td className="px-4 py-3 font-mono font-medium">{r.documentNumber}</td>
                  <td className="px-4 py-3 uppercase text-[11px] font-medium">
                    <span className={r.direction === 'output' ? 'text-[#7E6028]' : 'text-[#2D6242]'}>{r.direction}</span>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-[#141311]">{r.partyName}</p>
                    {r.partyGstin && <p className="font-mono text-[10px] text-[#8A8275]">{r.partyGstin}</p>}
                  </td>
                  <td className="px-4 py-3 font-mono">{r.hsnCode}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">{formatCurrency(r.taxableAmount, sym)}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">{formatCurrency(r.cgstAmount, sym)}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">{formatCurrency(r.sgstAmount, sym)}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">{formatCurrency(r.igstAmount, sym)}</td>
                  <td className="px-6 py-3 text-right font-mono font-medium tabular-nums">{formatCurrency(r.totalTax, sym)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
