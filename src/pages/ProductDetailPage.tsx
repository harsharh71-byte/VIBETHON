import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Plus } from 'lucide-react';
import type { JewelleryItem, PriceBreakdown } from '../../shared/types.ts';
import { ImageWithFallback } from '../components/ImageWithFallback.tsx';
import { PriceBreakdownCard } from '../components/PriceBreakdownCard.tsx';
import { useStore } from '../context/StoreContext.tsx';
import { api, extractApiError } from '../services/api.ts';
import { formatCarat, formatWeight } from '../utils/format.ts';

export function ProductDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { compareIds, toggleCompareId, settings } = useStore();

  const [item, setItem] = useState<JewelleryItem | null>(null);
  const [estimate, setEstimate] = useState<PriceBreakdown | null>(null);
  const [instruction, setInstruction] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!id) return;
    let active = true;
    setLoading(true);
    setError('');
    api
      .get<{
        item: JewelleryItem;
        estimate: PriceBreakdown | null;
        instruction: string;
      }>(`/jewellery/${encodeURIComponent(id)}`)
      .then((res) => {
        if (!active) return;
        setItem(res.data.item);
        setEstimate(res.data.estimate);
        setInstruction(res.data.instruction);
      })
      .catch((err) => {
        if (active) setError(extractApiError(err, 'Design could not be found.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="mx-auto max-w-[1280px] px-5 py-14 sm:px-8">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          <div className="aspect-[4/3] animate-pulse bg-[#F3F0EA] lg:col-span-6" />
          <div className="h-96 animate-pulse bg-[#F3F0EA] lg:col-span-6" />
        </div>
      </div>
    );
  }

  if (error || !item) {
    return (
      <div className="mx-auto max-w-[720px] px-5 py-20 text-center sm:px-8">
        <h1 className="font-editorial text-3xl font-semibold text-[#141311]">Design not found</h1>
        <p className="mt-2 text-sm text-[#5F594F]">{error}</p>
        <Link
          to="/explore"
          className="mt-6 inline-block bg-[#141311] px-6 py-3 text-sm font-medium text-[#FAF9F6]"
        >
          Return to Discovery
        </Link>
      </div>
    );
  }

  const available = item.isAvailable && item.quantity > 0;
  const isCompared = compareIds.includes(item.designId.toUpperCase());

  return (
    <div className="mx-auto max-w-[1280px] px-5 py-12 sm:px-8">
      <Link
        to="/explore"
        className="inline-flex items-center gap-2 text-xs font-medium text-[#5F594F] hover:text-[#141311]"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Back to Explore</span>
      </Link>

      <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-12">
        {/* Left: Photography + Specifications */}
        <div className="lg:col-span-6">
          <div className="aspect-[4/3] overflow-hidden border border-[#E5DFD3] bg-[#F3F0EA]">
            <ImageWithFallback src={item.imageUrl} alt={item.name} className="h-full w-full object-cover" />
          </div>

          <section className="mt-8 border border-[#E5DFD3] bg-white p-6">
            <h2 className="font-editorial text-2xl font-semibold text-[#141311]">Specifications</h2>
            <dl className="mt-4 grid grid-cols-1 gap-y-3 text-sm sm:grid-cols-2 sm:gap-x-8 tabular-nums">
              <div className="flex justify-between border-b border-[#EFECE5] pb-2">
                <dt className="text-[#5F594F]">Design ID</dt>
                <dd className="font-mono font-medium text-[#141311]">{item.designId}</dd>
              </div>
              <div className="flex justify-between border-b border-[#EFECE5] pb-2">
                <dt className="text-[#5F594F]">Material</dt>
                <dd className="text-[#141311]">{item.material}</dd>
              </div>
              <div className="flex justify-between border-b border-[#EFECE5] pb-2">
                <dt className="text-[#5F594F]">Category</dt>
                <dd className="text-[#141311]">{item.category}</dd>
              </div>
              <div className="flex justify-between border-b border-[#EFECE5] pb-2">
                <dt className="text-[#5F594F]">Purity / Grade</dt>
                <dd className="text-[#141311]">{item.purity}</dd>
              </div>
              <div className="flex justify-between border-b border-[#EFECE5] pb-2">
                <dt className="text-[#5F594F]">Gross Weight</dt>
                <dd className="font-mono text-[#141311]">{formatWeight(item.grossWeightGrams)}</dd>
              </div>
              <div className="flex justify-between border-b border-[#EFECE5] pb-2">
                <dt className="text-[#5F594F]">Net Metal Weight</dt>
                <dd className="font-mono text-[#141311]">{formatWeight(item.netMetalWeightGrams)}</dd>
              </div>
              {item.stoneWeightGrams > 0 && (
                <div className="flex justify-between border-b border-[#EFECE5] pb-2">
                  <dt className="text-[#5F594F]">Stone Weight</dt>
                  <dd className="font-mono text-[#141311]">{formatWeight(item.stoneWeightGrams)}</dd>
                </div>
              )}
              <div className="flex justify-between border-b border-[#EFECE5] pb-2">
                <dt className="text-[#5F594F]">Stock Quantity</dt>
                <dd className="font-mono text-[#141311]">{item.quantity}</dd>
              </div>
            </dl>

            {item.diamondDetails && (
              <div className="mt-6 border-t border-[#E5DFD3] pt-5">
                <h3 className="text-xs font-semibold text-[#7E6028]">Diamond Grading Details</h3>
                <dl className="mt-3 grid grid-cols-1 gap-y-2.5 text-sm sm:grid-cols-2 sm:gap-x-8 tabular-nums">
                  <div className="flex justify-between">
                    <dt className="text-[#5F594F]">Carat</dt>
                    <dd className="font-mono text-[#141311]">{formatCarat(item.diamondDetails.carat)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#5F594F]">Cut</dt>
                    <dd className="text-[#141311]">{item.diamondDetails.cut}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#5F594F]">Clarity</dt>
                    <dd className="text-[#141311]">{item.diamondDetails.clarity}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#5F594F]">Colour</dt>
                    <dd className="text-[#141311]">{item.diamondDetails.colour}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#5F594F]">Setting</dt>
                    <dd className="text-[#141311]">{item.diamondDetails.setting}</dd>
                  </div>
                  {item.diamondDetails.certification && (
                    <div className="flex justify-between">
                      <dt className="text-[#5F594F]">Certification</dt>
                      <dd className="text-[#141311]">{item.diamondDetails.certification}</dd>
                    </div>
                  )}
                </dl>
              </div>
            )}
          </section>
        </div>

        {/* Right: Contiguous Summary + Price Estimation */}
        <div className="space-y-6 lg:col-span-6">
          <div>
            <p className="text-xs text-[#5F594F]">
              <span className="font-mono font-medium text-[#141311]">{item.designId}</span>
              <span aria-hidden="true"> · </span>
              <span>{item.material}</span>
              <span aria-hidden="true"> · </span>
              <span>{item.category}</span>
              <span aria-hidden="true"> · </span>
              <span className={available ? 'font-medium text-[#2F5E3E]' : 'font-medium text-[#8C3B2B]'}>
                {available ? `${item.quantity} Available` : 'Out of Stock'}
              </span>
            </p>
            <h1 className="mt-2 font-editorial text-4xl font-semibold text-[#141311]">{item.name}</h1>
            <p className="mt-4 text-sm leading-relaxed text-[#5F594F]">{item.description}</p>

            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => toggleCompareId(item.designId)}
                className={`inline-flex items-center gap-2 border px-5 py-2.5 text-xs font-medium transition-colors cursor-pointer ${
                  isCompared
                    ? 'border-[#7E6028] bg-[#F7F3E9] text-[#7E6028]'
                    : 'border-[#141311] bg-white text-[#141311] hover:bg-[#141311] hover:text-white'
                }`}
              >
                {isCompared ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Plus className="h-3.5 w-3.5" aria-hidden="true" />}
                <span>{isCompared ? 'Added to Comparison' : 'Add to Compare'}</span>
              </button>
            </div>
          </div>

          {available && estimate ? (
            <PriceBreakdownCard
              estimate={estimate}
              currencySymbol={settings?.currencySymbol}
              instruction={instruction || settings?.customerInstruction}
            />
          ) : (
            <div className="border border-[#E6C5BE] bg-[#FDF5F3] p-6 text-sm text-[#8C3B2B]">
              This design is currently out of stock. Price estimation is unavailable for out-of-stock pieces.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
