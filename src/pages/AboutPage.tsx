import { Link } from 'react-router-dom';
import { useStore } from '../context/StoreContext.tsx';
import { formatCurrency, formatDate } from '../utils/format.ts';

export function AboutPage() {
  const { settings, latestRates } = useStore();
  const symbol = settings?.currencySymbol || '₹';

  return (
    <div className="mx-auto max-w-[1040px] px-5 py-16 sm:px-8">
      <div className="border-b border-[#E5DFD3] pb-8">
        <h1 className="font-editorial text-4xl font-semibold text-[#141311] sm:text-5xl">
          Crafted for transparency and effortless discovery
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#5F594F]">
          {settings?.storeName || 'AURELIA AI'} brings together fine jewellery curation, real-time inventory governance, and rate-backed price estimation—so customers arrive at the counter informed with their exact Design ID.
        </p>
      </div>

      <section className="mt-12 grid grid-cols-1 gap-10 md:grid-cols-2">
        <div>
          <h2 className="font-editorial text-2xl font-semibold text-[#141311]">How Our Estimation Works</h2>
          <p className="mt-3 text-sm leading-relaxed text-[#5F594F]">
            Every price estimate is computed exclusively by our backend pricing engine using stored net metal weight, configured wastage percentage, making charge structure (per gram, fixed, or percentage), separate diamond or stone value, and store tax rate. Diamond carat weight is never double-counted as metal weight.
          </p>
          <p className="mt-4 text-xs leading-relaxed text-[#7E6028]">
            {settings?.priceDisclaimer}
          </p>
        </div>

        <div className="border border-[#E5DFD3] bg-white p-6">
          <h2 className="font-editorial text-2xl font-semibold text-[#141311]">Active Formula</h2>
          <dl className="mt-4 space-y-2 text-sm text-[#5F594F]">
            <div className="flex justify-between gap-4 border-b border-[#EFECE5] pb-2">
              <dt className="font-medium text-[#141311]">Metal Value</dt>
              <dd className="text-right">Net Metal Weight × Rate</dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-[#EFECE5] pb-2">
              <dt className="font-medium text-[#141311]">Wastage</dt>
              <dd className="text-right">Metal Value × Wastage %</dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-[#EFECE5] pb-2">
              <dt className="font-medium text-[#141311]">Making Charges</dt>
              <dd className="text-right">Per Gram / Fixed / %</dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-[#EFECE5] pb-2">
              <dt className="font-medium text-[#141311]">Stone Value</dt>
              <dd className="text-right">Stored certified valuation</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="font-medium text-[#141311]">Total Estimate</dt>
              <dd className="text-right">Taxable Subtotal + {settings?.taxPercentage ?? 3}% Tax</dd>
            </div>
          </dl>
        </div>
      </section>

      <section className="mt-14 border border-[#E5DFD3] bg-white p-6 sm:p-8">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-editorial text-2xl font-semibold text-[#141311]">Current Reference Rates</h2>
          <p className="text-xs text-[#7E6028]">Manually maintained by store administrators</p>
        </div>
        <div className="mt-5 overflow-x-auto">
          <table className="w-full text-left text-sm tabular-nums">
            <thead>
              <tr className="border-b border-[#E5DFD3] text-xs text-[#5F594F]">
                <th className="py-2.5 pr-4 font-medium">Material</th>
                <th className="py-2.5 pr-4 font-medium">Purity / Grade</th>
                <th className="py-2.5 pr-4 font-medium text-right">Rate</th>
                <th className="py-2.5 font-medium text-right">Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE5]">
              {latestRates.map((rate) => (
                <tr key={rate.id}>
                  <td className="py-3 pr-4 font-medium text-[#141311]">{rate.material}</td>
                  <td className="py-3 pr-4 text-[#5F594F]">{rate.purity}</td>
                  <td className="py-3 pr-4 text-right font-mono text-[#141311]">
                    {formatCurrency(rate.ratePerUnit, symbol)} / {rate.unit}
                  </td>
                  <td className="py-3 text-right text-xs text-[#5F594F]">{formatDate(rate.effectiveDate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-[#E5DFD3] pt-8">
        <p className="text-sm text-[#5F594F]">
          {settings?.customerInstruction}
        </p>
        <Link
          to="/explore"
          className="bg-[#141311] px-6 py-3 text-sm font-medium text-[#FAF9F6] hover:bg-[#2A2722] whitespace-nowrap"
        >
          Find Your Perfect Jewellery
        </Link>
      </div>
    </div>
  );
}
