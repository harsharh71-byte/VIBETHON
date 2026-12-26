import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Trash2, X } from 'lucide-react';
import type { JewelleryItem, PriceBreakdown } from '../../shared/types.ts';
import { useStore } from '../context/StoreContext.tsx';
import { api } from '../services/api.ts';
import { formatCarat, formatCurrency, formatWeight } from '../utils/format.ts';
import { ImageWithFallback } from './ImageWithFallback.tsx';

interface ComparisonRow {
  item: JewelleryItem;
  estimate: PriceBreakdown | null;
}

export function CompareDrawer() {
  const { compareIds, compareOpen, setCompareOpen, removeCompareId, clearCompare, settings } = useStore();
  const [rows, setRows] = useState<ComparisonRow[]>([]);
  const [loading, setLoading] = useState(false);

  const symbol = settings?.currencySymbol || '₹';

  useEffect(() => {
    if (!compareOpen || compareIds.length === 0) {
      setRows([]);
      return;
    }
    let active = true;
    setLoading(true);
    api
      .get<{ comparisons: ComparisonRow[] }>(`/jewellery/compare?ids=${encodeURIComponent(compareIds.join(','))}`)
      .then((res) => {
        if (active) setRows(res.data.comparisons);
      })
      .catch(() => {
        if (active) setRows([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [compareOpen, compareIds]);

  if (compareIds.length === 0) return null;

  return (
    <>
      {!compareOpen && (
        <div className="fixed bottom-5 right-5 z-40">
          <button
            type="button"
            onClick={() => setCompareOpen(true)}
            className="border border-[#C8A860] bg-[#141311] px-5 py-3 text-xs font-medium text-[#FAF9F6] shadow-lg transition-colors hover:bg-[#2A2722] cursor-pointer whitespace-nowrap"
          >
            Compare Designs ({compareIds.length})
          </button>
        </div>
      )}

      {compareOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#141311]/55 p-0 sm:items-center sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Compare selected jewellery designs"
        >
          <div className="flex max-h-[88vh] w-full max-w-5xl flex-col border border-[#E5DFD3] bg-[#FAF9F6]">
            <div className="flex items-center justify-between border-b border-[#E5DFD3] px-6 py-4">
              <div>
                <h2 className="font-editorial text-2xl font-semibold text-[#141311]">Compare Designs</h2>
                <p className="text-xs text-[#5F594F]">Side-by-side comparison using live store estimates</p>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={clearCompare}
                  className="text-xs text-[#5F594F] underline hover:text-[#141311] cursor-pointer whitespace-nowrap"
                >
                  Clear all
                </button>
                <button
                  type="button"
                  onClick={() => setCompareOpen(false)}
                  aria-label="Close comparison"
                  className="border border-[#E5DFD3] bg-white p-2 text-[#141311] hover:border-[#7E6028] cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="overflow-auto p-6">
              {loading ? (
                <div className="py-12 text-center text-sm text-[#5F594F]">Loading live estimates…</div>
              ) : rows.length === 0 ? (
                <div className="py-12 text-center text-sm text-[#5F594F]">No available designs to compare.</div>
              ) : (
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {rows.map(({ item, estimate }) => (
                    <div key={item.designId} className="flex flex-col border border-[#E5DFD3] bg-white">
                      <div className="relative aspect-[4/3] bg-[#F3F0EA]">
                        <ImageWithFallback src={item.imageUrl} alt={item.name} className="h-full w-full object-cover" />
                        <button
                          type="button"
                          onClick={() => removeCompareId(item.designId)}
                          aria-label={`Remove ${item.designId}`}
                          className="absolute right-2 top-2 border border-[#E5DFD3] bg-white/95 p-1.5 text-[#141311] hover:text-[#8C3B2B] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                      <div className="flex flex-1 flex-col p-4 text-sm">
                        <p className="font-mono text-xs text-[#7E6028] tabular-nums">{item.designId}</p>
                        <Link
                          to={`/design/${encodeURIComponent(item.designId)}`}
                          onClick={() => setCompareOpen(false)}
                          className="mt-1 font-editorial text-lg font-semibold text-[#141311] hover:text-[#7E6028]"
                        >
                          {item.name}
                        </Link>
                        <dl className="mt-3 space-y-1.5 border-t border-[#EFECE5] pt-3 text-xs tabular-nums">
                          <div className="flex justify-between">
                            <dt className="text-[#5F594F]">Material</dt>
                            <dd className="text-[#141311]">{item.material} · {item.purity}</dd>
                          </div>
                          <div className="flex justify-between">
                            <dt className="text-[#5F594F]">Category</dt>
                            <dd className="text-[#141311]">{item.category}</dd>
                          </div>
                          <div className="flex justify-between">
                            <dt className="text-[#5F594F]">Net Metal Weight</dt>
                            <dd className="font-mono text-[#141311]">{formatWeight(item.netMetalWeightGrams)}</dd>
                          </div>
                          {item.diamondDetails && (
                            <div className="flex justify-between">
                              <dt className="text-[#5F594F]">Diamond</dt>
                              <dd className="font-mono text-[#141311]">
                                {formatCarat(item.diamondDetails.carat)} · {item.diamondDetails.clarity}
                              </dd>
                            </div>
                          )}
                          <div className="flex justify-between">
                            <dt className="text-[#5F594F]">Stock</dt>
                            <dd className="text-[#2F5E3E]">{item.quantity} available</dd>
                          </div>
                          <div className="flex justify-between border-t border-[#EFECE5] pt-2 text-sm font-semibold">
                            <dt className="text-[#141311]">Est. Total</dt>
                            <dd className="font-mono text-[#141311]">
                              {estimate ? formatCurrency(estimate.estimatedTotal, symbol) : '—'}
                            </dd>
                          </div>
                        </dl>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {settings?.customerInstruction && rows.length > 0 && (
                <p className="mt-5 border-t border-[#E5DFD3] pt-4 text-xs text-[#5F594F]">
                  {settings.customerInstruction}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
