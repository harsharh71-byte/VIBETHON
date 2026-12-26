import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, Sparkles } from 'lucide-react';
import type {
  AiParsedFilters,
  DiscoveryMatch,
  JewelleryCategory,
  JewelleryItem,
  MaterialType,
  PriceBreakdown,
} from '../../shared/types.ts';
import { JewelleryCard } from '../components/JewelleryCard.tsx';
import { PriceBreakdownCard } from '../components/PriceBreakdownCard.tsx';
import { useStore } from '../context/StoreContext.tsx';
import { api, extractApiError } from '../services/api.ts';

const MATERIALS: MaterialType[] = ['Gold', 'Silver', 'Platinum', 'Diamond'];

export function ExplorePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { materials, categories, settings } = useStore();

  const matFromUrl = searchParams.get('material') as MaterialType | null;
  const selectedMaterial: MaterialType | '' =
    matFromUrl && MATERIALS.includes(matFromUrl) ? matFromUrl : '';

  const [selectedCategory, setSelectedCategory] = useState<JewelleryCategory | ''>('');
  const [preferredWeight, setPreferredWeight] = useState('');
  const [preferredCarat, setPreferredCarat] = useState('');
  const [searchText, setSearchText] = useState('');

  const [results, setResults] = useState<DiscoveryMatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tolerance, setTolerance] = useState({ weightGrams: 4, diamondCarats: 0.5 });

  // Design ID validation state
  const [designIdInput, setDesignIdInput] = useState('');
  const [validating, setValidating] = useState(false);
  const [validationError, setValidationError] = useState('');
  const [validatedResult, setValidatedResult] = useState<{
    item: JewelleryItem;
    estimate: PriceBreakdown;
    instruction: string;
  } | null>(null);
  const validationSectionRef = useRef<HTMLElement>(null);

  // Aurelia Intelligence natural language search state
  const [aiQuery, setAiQuery] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiResponse, setAiResponse] = useState<{
    filters: AiParsedFilters;
    recommendation: string;
  } | null>(null);

  const availableCategories = useMemo(() => {
    if (!selectedMaterial) return categories.map((c) => c.name);
    const mat = materials.find((m) => m.name === selectedMaterial);
    return mat ? mat.allowedCategories : categories.map((c) => c.name);
  }, [selectedMaterial, materials, categories]);

  const fetchMatches = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams();
      if (selectedMaterial) qs.set('material', selectedMaterial);
      if (selectedCategory) qs.set('category', selectedCategory);
      if (selectedMaterial === 'Diamond') {
        if (preferredCarat.trim()) qs.set('preferredCarat', preferredCarat.trim());
      } else {
        if (preferredWeight.trim()) qs.set('preferredWeight', preferredWeight.trim());
      }
      if (searchText.trim()) qs.set('search', searchText.trim());

      const res = await api.get<{
        items: DiscoveryMatch[];
        tolerance: { weightGrams: number; diamondCarats: number };
      }>(`/jewellery?${qs.toString()}`);
      setResults(res.data.items);
      if (res.data.tolerance) setTolerance(res.data.tolerance);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load available designs.'));
    } finally {
      setLoading(false);
    }
  }, [selectedMaterial, selectedCategory, preferredWeight, preferredCarat, searchText]);

  useEffect(() => {
    void fetchMatches();
  }, [fetchMatches]);

  const handleMaterialSelect = (mat: MaterialType | '') => {
    setSelectedCategory('');
    setPreferredWeight('');
    setPreferredCarat('');
    setAiResponse(null);
    setAiError('');
    setValidatedResult(null);
    setValidationError('');
    if (mat) {
      setSearchParams({ material: mat });
    } else {
      setSearchParams({});
    }
  };

  const handleValidateDesignId = async (targetId?: string) => {
    const idToCheck = (targetId ?? designIdInput).trim().toUpperCase();
    if (!idToCheck) {
      setValidationError('Please enter a Design ID to validate.');
      return;
    }
    setDesignIdInput(idToCheck);
    setValidating(true);
    setValidationError('');
    setValidatedResult(null);

    try {
      const payload: Record<string, unknown> = { designId: idToCheck, saveQuote: true };
      if (selectedMaterial) payload.material = selectedMaterial;
      if (selectedCategory) payload.category = selectedCategory;
      if (selectedMaterial === 'Diamond' && preferredCarat.trim()) {
        payload.preferredCarat = Number(preferredCarat);
      } else if (selectedMaterial !== 'Diamond' && preferredWeight.trim()) {
        payload.preferredWeight = Number(preferredWeight);
      }

      const res = await api.post<{
        valid: boolean;
        item: JewelleryItem;
        estimate: PriceBreakdown;
        instruction: string;
      }>('/jewellery/validate-design', payload);

      setValidatedResult({
        item: res.data.item,
        estimate: res.data.estimate,
        instruction: res.data.instruction,
      });
      validationSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (err) {
      setValidationError(extractApiError(err, 'Design ID could not be validated.'));
      validationSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } finally {
      setValidating(false);
    }
  };

  const handleAiDiscover = async (e: FormEvent) => {
    e.preventDefault();
    if (!aiQuery.trim()) return;
    setAiLoading(true);
    setAiError('');
    setAiResponse(null);
    try {
      const res = await api.post<{
        filters: AiParsedFilters;
        matches: DiscoveryMatch[];
        recommendation: string;
      }>('/ai/discover', { query: aiQuery.trim() });

      setAiResponse({
        filters: res.data.filters,
        recommendation: res.data.recommendation,
      });
      setResults(res.data.matches);
      if (res.data.filters.material) setSearchParams({ material: res.data.filters.material });
      if (res.data.filters.category) setSelectedCategory(res.data.filters.category);
    } catch (err) {
      setAiError(extractApiError(err, 'Aurelia Intelligence is currently unavailable.'));
    } finally {
      setAiLoading(false);
    }
  };

  const clearFilters = () => {
    setSelectedCategory('');
    setPreferredWeight('');
    setPreferredCarat('');
    setSearchText('');
    setAiResponse(null);
    setAiError('');
    setValidatedResult(null);
    setValidationError('');
    setSearchParams({});
  };

  const weightRangeHint =
    selectedMaterial === 'Diamond'
      ? `Matches within ±${tolerance.diamondCarats} ct`
      : `Matches within ±${tolerance.weightGrams} g`;

  return (
    <div className="mx-auto max-w-[1280px] px-5 py-12 sm:px-8">
      {/* Page Heading */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5DFD3] pb-6">
        <div>
          <h1 className="font-editorial text-4xl font-semibold text-[#141311] sm:text-5xl">
            Intelligent Design Discovery
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#5F594F]">
            Filter live available inventory by material, category, and preferred weight or carat—then validate any Design ID for an itemized backend estimate.
          </p>
        </div>
        <button
          type="button"
          onClick={clearFilters}
          className="text-xs font-medium text-[#7E6028] underline hover:text-[#141311] cursor-pointer whitespace-nowrap"
        >
          Reset all filters
        </button>
      </div>

      {/* Aurelia Intelligence Natural Language Discovery */}
      <section className="mt-8 border border-[#DDD3BE] bg-white p-6" aria-label="Aurelia Intelligence search">
        <div className="flex items-center gap-2 text-[#141311]">
          <Sparkles className="h-4 w-4 text-[#7E6028]" aria-hidden="true" />
          <h2 className="font-editorial text-xl font-semibold">Aurelia Intelligence Search</h2>
        </div>
        <p className="mt-1 text-xs text-[#5F594F]">
          Describe what you want in natural language. Matching results always come from verified available stock.
        </p>

        <form onSubmit={handleAiDiscover} className="mt-4 flex flex-col gap-3 sm:flex-row">
          <label htmlFor="ai-discover-input" className="sr-only">
            Describe the jewellery you are looking for
          </label>
          <input
            id="ai-discover-input"
            type="text"
            value={aiQuery}
            onChange={(e) => setAiQuery(e.target.value)}
            placeholder="e.g. Find silver bracelets around 15 grams, or lightweight gold rings for daily wear"
            className="flex-1 border border-[#D8D0C0] bg-[#FAF9F6] px-4 py-2.5 text-sm text-[#141311] placeholder:text-[#8C8477] focus:border-[#7E6028] focus:bg-white"
          />
          <button
            type="submit"
            disabled={aiLoading || aiQuery.trim().length < 3}
            className="bg-[#141311] px-6 py-2.5 text-sm font-medium text-[#FAF9F6] transition-colors hover:bg-[#2A2722] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {aiLoading ? 'Searching…' : 'Ask Aurelia'}
          </button>
        </form>

        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#5F594F]">
          <span>Try:</span>
          {[
            'Lightweight gold rings for daily wear',
            'Silver bracelets around 15 grams',
            'Diamond earrings below 2 carats',
          ].map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => setAiQuery(sample)}
              className="text-[#7E6028] underline hover:text-[#141311] cursor-pointer"
            >
              {sample}
            </button>
          ))}
        </div>

        {aiError && (
          <p className="mt-4 border border-[#E6C5BE] bg-[#FDF5F3] px-4 py-3 text-xs text-[#8C3B2B]" role="alert">
            {aiError}
          </p>
        )}

        {aiResponse && (
          <div className="mt-4 border-t border-[#EFECE5] pt-4 text-sm">
            <p className="text-xs font-medium text-[#7E6028]">
              AI Curated Suggestion · Interpreted filters: {aiResponse.filters.summary}
            </p>
            {aiResponse.recommendation && (
              <p className="mt-2 leading-relaxed text-[#3B362F]">{aiResponse.recommendation}</p>
            )}
          </div>
        )}
      </section>

      {/* Guided 3-Step Filter Bar */}
      <section className="mt-8 border border-[#E5DFD3] bg-white p-6" aria-label="Guided jewellery filters">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Step 1: Material */}
          <div className="lg:col-span-5">
            <p className="text-xs font-medium text-[#5F594F]">01. Select Material</p>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => handleMaterialSelect('')}
                className={`px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer border ${
                  selectedMaterial === ''
                    ? 'border-[#141311] bg-[#141311] text-[#FAF9F6]'
                    : 'border-[#E5DFD3] bg-[#FAF9F6] text-[#141311] hover:border-[#C8A860]'
                }`}
              >
                All
              </button>
              {MATERIALS.map((mat) => (
                <button
                  key={mat}
                  type="button"
                  onClick={() => handleMaterialSelect(mat)}
                  className={`px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer border ${
                    selectedMaterial === mat
                      ? 'border-[#141311] bg-[#141311] text-[#FAF9F6]'
                      : 'border-[#E5DFD3] bg-[#FAF9F6] text-[#141311] hover:border-[#C8A860]'
                  }`}
                >
                  {mat}
                </button>
              ))}
            </div>
          </div>

          {/* Step 2: Category */}
          <div className="lg:col-span-3">
            <label htmlFor="filter-category" className="block text-xs font-medium text-[#5F594F]">
              02. Select Category
            </label>
            <select
              id="filter-category"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value as JewelleryCategory | '')}
              className="mt-2.5 w-full border border-[#D8D0C0] bg-[#FAF9F6] px-3.5 py-2 text-sm text-[#141311] focus:border-[#7E6028]"
            >
              <option value="">All relevant categories</option>
              {availableCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {/* Step 3: Preferred Weight / Carat */}
          <div className="lg:col-span-4">
            {selectedMaterial === 'Diamond' ? (
              <>
                <label htmlFor="filter-carat" className="block text-xs font-medium text-[#5F594F]">
                  03. Preferred Carat ({weightRangeHint})
                </label>
                <input
                  id="filter-carat"
                  type="number"
                  min="0.1"
                  max="50"
                  step="0.1"
                  value={preferredCarat}
                  onChange={(e) => setPreferredCarat(e.target.value)}
                  placeholder="e.g. 2.0"
                  className="mt-2.5 w-full border border-[#D8D0C0] bg-[#FAF9F6] px-3.5 py-2 font-mono text-sm text-[#141311] tabular-nums focus:border-[#7E6028]"
                />
              </>
            ) : (
              <>
                <label htmlFor="filter-weight" className="block text-xs font-medium text-[#5F594F]">
                  03. Preferred Weight in grams ({weightRangeHint})
                </label>
                <input
                  id="filter-weight"
                  type="number"
                  min="0.5"
                  max="500"
                  step="0.5"
                  value={preferredWeight}
                  onChange={(e) => setPreferredWeight(e.target.value)}
                  placeholder="e.g. 20"
                  className="mt-2.5 w-full border border-[#D8D0C0] bg-[#FAF9F6] px-3.5 py-2 font-mono text-sm text-[#141311] tabular-nums focus:border-[#7E6028]"
                />
              </>
            )}
          </div>
        </div>

        {/* Optional quick keyword search */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-[#EFECE5] pt-4">
          <div className="relative w-full max-w-sm">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8C8477]"
              aria-hidden="true"
            />
            <label htmlFor="keyword-search" className="sr-only">
              Search by name, tag, or Design ID
            </label>
            <input
              id="keyword-search"
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Search name, style, or Design ID"
              className="w-full border border-[#D8D0C0] bg-[#FAF9F6] py-2 pl-9 pr-3 text-sm text-[#141311] focus:border-[#7E6028]"
            />
          </div>
          <p className="text-xs text-[#5F594F] tabular-nums">
            Showing <span className="font-medium text-[#141311]">{results.length}</span> available{' '}
            {results.length === 1 ? 'design' : 'designs'}
            {(preferredWeight || preferredCarat) && ' · sorted by closeness'}
          </p>
        </div>
      </section>

      {/* Step 4: Matching Available Designs */}
      <section className="mt-10" aria-label="Matching available jewellery designs">
        {error && (
          <div className="border border-[#E6C5BE] bg-[#FDF5F3] p-5 text-sm text-[#8C3B2B]" role="alert">
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="h-96 animate-pulse border border-[#E5DFD3] bg-[#F3F0EA]" />
            ))}
          </div>
        ) : results.length === 0 ? (
          <div className="border border-[#E5DFD3] bg-white px-6 py-16 text-center">
            <h3 className="font-editorial text-2xl font-semibold text-[#141311]">No available matches</h3>
            <p className="mx-auto mt-2 max-w-md text-sm text-[#5F594F]">
              No currently in-stock pieces match these criteria. Adjust your preferred weight or explore another category.
            </p>
            <button
              type="button"
              onClick={clearFilters}
              className="mt-5 border border-[#141311] px-5 py-2.5 text-xs font-medium text-[#141311] hover:bg-[#141311] hover:text-white transition-colors cursor-pointer"
            >
              Show All Available Designs
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {results.map((item) => (
              <JewelleryCard
                key={item.id}
                item={item}
                onSelectForValidation={(dId) => void handleValidateDesignId(dId)}
              />
            ))}
          </div>
        )}
      </section>

      {/* Step 5 & 6: Design ID Validation & Price Estimate */}
      <section
        ref={validationSectionRef}
        className="mt-16 border-t border-[#E5DFD3] pt-12"
        aria-label="Design ID validation and price estimate"
      >
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <h2 className="font-editorial text-3xl font-semibold text-[#141311]">
              04. Validate Design ID & Estimate
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#5F594F]">
              Enter a Design ID or click “Estimate Price” on any card above. We verify stock availability and matching criteria before generating an itemized estimate.
            </p>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleValidateDesignId();
              }}
              className="mt-6 flex flex-col gap-3 sm:flex-row"
            >
              <label htmlFor="design-id-validate" className="sr-only">
                Design ID
              </label>
              <input
                id="design-id-validate"
                type="text"
                value={designIdInput}
                onChange={(e) => setDesignIdInput(e.target.value.toUpperCase())}
                placeholder="e.g. AUR-G-102"
                className="flex-1 border border-[#D8D0C0] bg-white px-4 py-2.5 font-mono text-sm uppercase text-[#141311] focus:border-[#7E6028]"
              />
              <button
                type="submit"
                disabled={validating}
                className="bg-[#141311] px-6 py-2.5 text-sm font-medium text-[#FAF9F6] transition-colors hover:bg-[#2A2722] disabled:opacity-50 whitespace-nowrap cursor-pointer"
              >
                {validating ? 'Validating…' : 'Get Estimate'}
              </button>
            </form>

            {validationError && (
              <div
                className="mt-4 border border-[#E6C5BE] bg-[#FDF5F3] p-4 text-sm text-[#8C3B2B]"
                role="alert"
              >
                {validationError}
              </div>
            )}
          </div>

          <div className="lg:col-span-7">
            {validatedResult ? (
              <PriceBreakdownCard
                estimate={validatedResult.estimate}
                currencySymbol={settings?.currencySymbol}
                instruction={validatedResult.instruction}
              />
            ) : (
              <div className="flex h-full min-h-[200px] items-center justify-center border border-dashed border-[#D8D0C0] bg-white/70 p-8 text-center text-sm text-[#5F594F]">
                Select any design card or enter a valid Design ID to view its transparent price breakdown.
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
