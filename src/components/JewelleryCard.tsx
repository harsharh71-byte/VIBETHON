import { Link } from 'react-router-dom';
import { Check, Plus } from 'lucide-react';
import type { DiscoveryMatch } from '../../shared/types.ts';
import { useStore } from '../context/StoreContext.tsx';
import { formatCarat, formatWeight } from '../utils/format.ts';
import { ImageWithFallback } from './ImageWithFallback.tsx';

interface JewelleryCardProps {
  item: DiscoveryMatch;
  onSelectForValidation?: (designId: string) => void;
}

export function JewelleryCard({ item, onSelectForValidation }: JewelleryCardProps) {
  const { compareIds, toggleCompareId } = useStore();
  const isCompared = compareIds.includes(item.designId.toUpperCase());
  const available = item.isAvailable && item.quantity > 0;

  return (
    <article className="group flex flex-col border border-[#E5DFD3] bg-white transition-all duration-200 hover:-translate-y-0.5 hover:border-[#C8A860]">
      <Link
        to={`/design/${encodeURIComponent(item.designId)}`}
        className="relative aspect-[4/3] w-full overflow-hidden bg-[#F3F0EA] focus-visible:outline-2"
      >
        <ImageWithFallback
          src={item.imageUrl}
          alt={item.name}
          className="h-full w-full object-cover group-hover:scale-[1.03]"
        />
      </Link>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center justify-between gap-2 text-xs text-[#5F594F]">
          <span className="font-mono font-medium text-[#141311] tabular-nums">{item.designId}</span>
          <span className={available ? 'text-[#2F5E3E] font-medium' : 'text-[#8C3B2B] font-medium'}>
            {available ? 'Available' : 'Out of stock'}
          </span>
        </div>

        <Link
          to={`/design/${encodeURIComponent(item.designId)}`}
          className="mt-2 font-editorial text-xl font-semibold leading-snug text-[#141311] hover:text-[#7E6028] transition-colors"
        >
          {item.name}
        </Link>

        <p className="mt-1.5 text-xs text-[#5F594F] tabular-nums">
          <span>{item.material}</span>
          <span aria-hidden="true"> · </span>
          <span>{item.category}</span>
          <span aria-hidden="true"> · </span>
          <span>{item.purity}</span>
        </p>

        <div className="mt-4 flex flex-wrap items-baseline gap-x-4 gap-y-1 border-t border-[#EFECE5] pt-3.5 text-sm tabular-nums text-[#141311]">
          {item.material === 'Diamond' && item.diamondDetails ? (
            <>
              <span className="font-medium">{formatCarat(item.diamondDetails.carat)}</span>
              <span className="text-xs text-[#5F594F]">Net metal {formatWeight(item.netMetalWeightGrams)}</span>
            </>
          ) : (
            <span className="font-medium">{formatWeight(item.netMetalWeightGrams)}</span>
          )}
          {item.weightDelta !== undefined && (
            <span className="text-xs text-[#7E6028]">
              {item.weightDelta === 0 ? 'Exact match' : `${item.weightDelta.toFixed(1)}g from target`}
            </span>
          )}
          {item.caratDelta !== undefined && (
            <span className="text-xs text-[#7E6028]">
              {item.caratDelta === 0 ? 'Exact match' : `${item.caratDelta.toFixed(2)} ct from target`}
            </span>
          )}
        </div>

        <div className="mt-4 flex items-center gap-2 pt-1">
          {onSelectForValidation ? (
            <button
              type="button"
              onClick={() => onSelectForValidation(item.designId)}
              className="flex-1 bg-[#141311] px-4 py-2 text-xs font-medium text-[#FAF9F6] transition-colors hover:bg-[#2C2924] whitespace-nowrap cursor-pointer"
            >
              Estimate Price
            </button>
          ) : (
            <Link
              to={`/design/${encodeURIComponent(item.designId)}`}
              className="flex-1 bg-[#141311] px-4 py-2 text-center text-xs font-medium text-[#FAF9F6] transition-colors hover:bg-[#2C2924] whitespace-nowrap"
            >
              View Details
            </Link>
          )}

          <button
            type="button"
            onClick={() => toggleCompareId(item.designId)}
            aria-label={isCompared ? `Remove ${item.designId} from comparison` : `Compare ${item.designId}`}
            className={`inline-flex items-center justify-center gap-1 border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isCompared
                ? 'border-[#7E6028] bg-[#F7F3E9] text-[#7E6028]'
                : 'border-[#E5DFD3] bg-white text-[#141311] hover:border-[#7E6028]'
            }`}
          >
            {isCompared ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Plus className="h-3.5 w-3.5" aria-hidden="true" />}
            <span>{isCompared ? 'Added' : 'Compare'}</span>
          </button>
        </div>
      </div>
    </article>
  );
}
