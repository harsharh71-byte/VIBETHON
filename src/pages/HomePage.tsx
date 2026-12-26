import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import type { DiscoveryMatch } from '../../shared/types.ts';
import { ImageWithFallback } from '../components/ImageWithFallback.tsx';
import { JewelleryCard } from '../components/JewelleryCard.tsx';
import { useStore } from '../context/StoreContext.tsx';
import { api } from '../services/api.ts';
import { formatCurrency, formatDate } from '../utils/format.ts';

const HERO_IMAGE = '/src/assets/images/hero_aurelia_atelier_1798262879148.jpg';

const MATERIAL_CARDS = [
  {
    name: 'Gold',
    subtitle: '18K, 22K & 24K hallmarked creations',
    image: '/src/assets/images/gold_necklace_editorial_1798262881052.jpg',
  },
  {
    name: 'Silver',
    subtitle: '925 sterling & 999 fine silhouettes',
    image: '/src/assets/images/silver_bracelet_artisan_1798262881865.jpg',
  },
  {
    name: 'Platinum',
    subtitle: 'Architectural Pt950 enduring lustre',
    image: '/src/assets/images/platinum_pendant_modern_1798262882976.jpg',
  },
  {
    name: 'Diamond',
    subtitle: 'Certified solitaires & fine pavé',
    image: '/src/assets/images/diamond_ring_solitaire_1798262880867.jpg',
  },
];

export function HomePage() {
  const { latestRates, settings } = useStore();
  const [featured, setFeatured] = useState<DiscoveryMatch[]>([]);
  const [loading, setLoading] = useState(true);

  const symbol = settings?.currencySymbol || '₹';

  useEffect(() => {
    let active = true;
    api
      .get<{ items: DiscoveryMatch[] }>('/jewellery')
      .then((res) => {
        if (!active) return;
        const favs = res.data.items.filter((i) => i.featured).slice(0, 6);
        setFeatured(favs.length >= 3 ? favs : res.data.items.slice(0, 6));
      })
      .catch(() => {
        if (active) setFeatured([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const highlightRates = [
    latestRates.find((r) => r.material === 'Gold' && r.purity === '24K'),
    latestRates.find((r) => r.material === 'Gold' && r.purity === '22K'),
    latestRates.find((r) => r.material === 'Silver' && r.purity === '925'),
    latestRates.find((r) => r.material === 'Platinum' && r.purity === '950'),
  ].filter(Boolean);

  return (
    <div>
      {/* 1. Editorial Hero Section */}
      <section className="relative overflow-hidden bg-[#141311] text-[#FAF9F6]">
        <div className="mx-auto grid max-w-[1280px] grid-cols-1 items-stretch lg:grid-cols-12">
          <div className="flex flex-col justify-center px-5 py-16 sm:px-8 lg:col-span-5 lg:py-24 lg:pr-12">
            <h1 className="font-editorial text-[clamp(2.5rem,4.4vw,4rem)] font-medium leading-[1.08] tracking-tight text-[#FAF9F6]">
              Precision discovery for fine jewellery
            </h1>
            <p className="mt-5 max-w-md text-base leading-relaxed text-[#CFC8BB]">
              Explore live in-stock designs filtered by material, category, and exact preferred weight—with transparent, rate-backed price estimates.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-4">
              <Link
                to="/explore"
                className="inline-flex items-center gap-2.5 bg-[#C8A860] px-6 py-3.5 text-sm font-medium text-[#141311] transition-colors hover:bg-[#D5B976] whitespace-nowrap"
              >
                <span>Find Your Perfect Jewellery</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                to="/about"
                className="border-b border-[#8C8477] py-1 text-sm text-[#E5DFD3] transition-colors hover:border-[#C8A860] hover:text-white whitespace-nowrap"
              >
                How pricing works
              </Link>
            </div>
          </div>

          <div className="relative min-h-[300px] lg:col-span-7 lg:min-h-[540px]">
            <ImageWithFallback
              src={HERO_IMAGE}
              alt="Sculptural 22K gold collar necklace and diamond ring resting on honed basalt and travertine"
              className="h-full w-full object-cover"
            />
            <div
              className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#141311]/55 via-transparent to-transparent"
              aria-hidden="true"
            />
          </div>
        </div>
      </section>

      {/* Current Manual Metal Rates Strip */}
      {highlightRates.length > 0 && (
        <section className="border-b border-[#E5DFD3] bg-white" aria-label="Reference metal rates">
          <div className="mx-auto grid max-w-[1280px] grid-cols-2 divide-y divide-[#EFECE5] px-5 sm:grid-cols-4 sm:divide-x sm:divide-y-0 sm:px-8">
            {highlightRates.map((rate) => (
              <div key={rate!.id} className="py-5 sm:px-6 first:sm:pl-0 last:sm:pr-0">
                <p className="text-xs text-[#5F594F]">
                  {rate!.material} {rate!.purity} · per {rate!.unit}
                </p>
                <p className="mt-1 font-mono text-lg font-medium text-[#141311] tabular-nums">
                  {formatCurrency(rate!.ratePerUnit, symbol)}
                </p>
                <p className="mt-0.5 text-[11px] text-[#7E6028]">
                  Manual entry · {formatDate(rate!.effectiveDate)}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 2. Material Collections */}
      <section className="mx-auto max-w-[1280px] px-5 pt-20 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5DFD3] pb-5">
          <div>
            <h2 className="font-editorial text-3xl font-semibold text-[#141311] sm:text-4xl">
              Explore by Material
            </h2>
            <p className="mt-2 text-sm text-[#5F594F]">
              Curated designs matched within ±{settings?.weightToleranceGrams ?? 4} g (or ±{settings?.diamondCaratTolerance ?? 0.5} ct for diamonds).
            </p>
          </div>
          <Link to="/explore" className="text-sm font-medium text-[#7E6028] hover:text-[#141311] whitespace-nowrap">
            Open full discovery studio →
          </Link>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {MATERIAL_CARDS.map((card) => (
            <Link
              key={card.name}
              to={`/explore?material=${encodeURIComponent(card.name)}`}
              className="group flex flex-col border border-[#E5DFD3] bg-white transition-all duration-200 hover:-translate-y-0.5 hover:border-[#C8A860]"
            >
              <div className="aspect-[4/3] overflow-hidden bg-[#F3F0EA]">
                <ImageWithFallback
                  src={card.image}
                  alt={`${card.name} jewellery collection`}
                  className="h-full w-full object-cover group-hover:scale-[1.03]"
                />
              </div>
              <div className="p-5">
                <h3 className="font-editorial text-2xl font-semibold text-[#141311] group-hover:text-[#7E6028] transition-colors">
                  {card.name}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#5F594F]">{card.subtitle}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 3. Featured Designs */}
      <section className="mx-auto max-w-[1280px] px-5 pt-20 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5DFD3] pb-5">
          <div>
            <h2 className="font-editorial text-3xl font-semibold text-[#141311] sm:text-4xl">
              Signature Creations
            </h2>
            <p className="mt-2 text-sm text-[#5F594F]">
              Currently available pieces ready for transparent estimation in our showroom catalogue.
            </p>
          </div>
          <Link to="/explore" className="text-sm font-medium text-[#7E6028] hover:text-[#141311] whitespace-nowrap">
            Browse all available →
          </Link>
        </div>

        {loading ? (
          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-96 animate-pulse border border-[#E5DFD3] bg-[#F3F0EA]" />
            ))}
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((item) => (
              <JewelleryCard key={item.id} item={item} />
            ))}
          </div>
        )}
      </section>

      {/* 4. Craft & Transparent Valuation Philosophy */}
      <section className="mx-auto max-w-[1280px] px-5 pt-20 sm:px-8">
        <div className="grid grid-cols-1 gap-10 border border-[#E5DFD3] bg-white p-8 sm:p-12 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-6">
            <h2 className="font-editorial text-3xl font-semibold text-[#141311] sm:text-4xl">
              Transparent pricing before you visit the counter
            </h2>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-[#5F594F]">
              Every design in the Aurelia catalogue carries a unique Design ID. Filter by your preferred material and weight, validate the Design ID, and review an itemized estimate spanning net metal value, wastage, making charges, stone value, and tax.
            </p>
            <div className="mt-7">
              <Link
                to="/explore"
                className="inline-flex items-center gap-2 bg-[#141311] px-6 py-3 text-sm font-medium text-[#FAF9F6] transition-colors hover:bg-[#2A2722]"
              >
                <span>Start Discovery</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 border-t border-[#E5DFD3] pt-8 sm:grid-cols-3 lg:col-span-6 lg:border-l lg:border-t-0 lg:pl-10 lg:pt-0">
            <div>
              <p className="font-editorial text-2xl font-semibold text-[#7E6028]">01</p>
              <h3 className="mt-1 text-sm font-semibold text-[#141311]">Select & Match</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#5F594F]">
                Choose material, category, and preferred weight or carat to surface in-stock matches.
              </p>
            </div>
            <div>
              <p className="font-editorial text-2xl font-semibold text-[#7E6028]">02</p>
              <h3 className="mt-1 text-sm font-semibold text-[#141311]">Validate ID</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#5F594F]">
                Confirm availability and generate an itemized estimate using current store rates.
              </p>
            </div>
            <div>
              <p className="font-editorial text-2xl font-semibold text-[#7E6028]">03</p>
              <h3 className="mt-1 text-sm font-semibold text-[#141311]">Visit Showroom</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#5F594F]">
                Note your Design ID and share it directly with our store representative.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
