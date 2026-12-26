import type { PriceBreakdown } from '../../shared/types.ts';
import { formatCarat, formatCurrency, formatDate, formatWeight } from '../utils/format.ts';

interface PriceBreakdownCardProps {
  estimate: PriceBreakdown;
  currencySymbol?: string;
  instruction?: string;
}

export function PriceBreakdownCard({
  estimate,
  currencySymbol = '₹',
  instruction,
}: PriceBreakdownCardProps) {
  const makingLabel =
    estimate.makingChargeType === 'per_gram'
      ? `Making charges (${formatCurrency(estimate.makingChargeInput, currencySymbol)}/g)`
      : estimate.makingChargeType === 'percentage'
        ? `Making charges (${estimate.makingChargeInput}%)`
        : 'Making charges (fixed)';

  return (
    <div className="border border-[#E5DFD3] bg-white p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#EFECE5] pb-4">
        <div>
          <h3 className="font-editorial text-2xl font-semibold text-[#141311]">Estimated Price Breakdown</h3>
          <p className="mt-1 text-xs text-[#5F594F] tabular-nums">
            <span className="font-mono text-[#141311]">{estimate.designId}</span>
            <span aria-hidden="true"> · </span>
            <span>{estimate.material} ({estimate.purity})</span>
            <span aria-hidden="true"> · </span>
            <span>Rate updated {formatDate(estimate.rateEffectiveDate)}</span>
          </p>
        </div>
        <p className="font-mono text-xs text-[#7E6028] tabular-nums">
          {formatCurrency(estimate.rateUsedPerUnit, currencySymbol)} / {estimate.rateUnit} (manual)
        </p>
      </div>

      <dl className="mt-4 space-y-2.5 text-sm">
        <div className="flex items-center justify-between gap-4">
          <dt className="text-[#5F594F]">
            Metal value ({formatWeight(estimate.netMetalWeightGrams)} net metal)
          </dt>
          <dd className="font-mono tabular-nums text-[#141311]">
            {formatCurrency(estimate.metalValue, currencySymbol)}
          </dd>
        </div>

        <div className="flex items-center justify-between gap-4">
          <dt className="text-[#5F594F]">Wastage ({estimate.wastagePercentage}%)</dt>
          <dd className="font-mono tabular-nums text-[#141311]">
            {formatCurrency(estimate.wastageCharge, currencySymbol)}
          </dd>
        </div>

        <div className="flex items-center justify-between gap-4">
          <dt className="text-[#5F594F]">{makingLabel}</dt>
          <dd className="font-mono tabular-nums text-[#141311]">
            {formatCurrency(estimate.makingCharges, currencySymbol)}
          </dd>
        </div>

        <div className="flex items-center justify-between gap-4">
          <dt className="text-[#5F594F]">
            Stone value{estimate.diamondCarat ? ` (${formatCarat(estimate.diamondCarat)} diamond)` : ''}
          </dt>
          <dd className="font-mono tabular-nums text-[#141311]">
            {formatCurrency(estimate.stoneValue, currencySymbol)}
          </dd>
        </div>

        <div className="flex items-center justify-between gap-4 border-t border-[#EFECE5] pt-2.5">
          <dt className="text-[#5F594F]">Taxable subtotal</dt>
          <dd className="font-mono tabular-nums text-[#141311]">
            {formatCurrency(estimate.taxableAmount, currencySymbol)}
          </dd>
        </div>

        <div className="flex items-center justify-between gap-4">
          <dt className="text-[#5F594F]">Tax ({estimate.taxPercentage}%)</dt>
          <dd className="font-mono tabular-nums text-[#141311]">
            {formatCurrency(estimate.taxAmount, currencySymbol)}
          </dd>
        </div>

        <div className="flex items-baseline justify-between gap-4 border-t border-[#141311] pt-3.5">
          <dt className="font-editorial text-xl font-semibold text-[#141311]">Estimated Total</dt>
          <dd className="font-mono text-xl font-semibold tabular-nums text-[#141311]">
            {formatCurrency(estimate.estimatedTotal, currencySymbol)}
          </dd>
        </div>
      </dl>

      {instruction && (
        <div className="mt-5 border border-[#DDD3BE] bg-[#FAF7F0] p-4 text-sm text-[#141311]">
          <p className="font-medium">Next step</p>
          <p className="mt-1 text-[#4A443B]">{instruction}</p>
        </div>
      )}

      <p className="mt-4 text-xs leading-relaxed text-[#5F594F]">{estimate.disclaimer}</p>
    </div>
  );
}
