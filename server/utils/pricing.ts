import type {
  BusinessSettings,
  DiscoveryMatch,
  JewelleryItem,
  MaterialType,
  MetalRateRecord,
  PriceBreakdown,
} from '../../shared/types.ts';

/**
 * Round monetary figures to 2 decimal places safely.
 */
export function roundCurrency(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Select the most recent applicable metal rate for an item.
 * For Diamond pieces, the metal value uses the underlying metal base (Gold/Platinum/Silver)
 * without double-counting diamond weight as metal weight.
 */
export function findApplicableMetalRate(
  item: Pick<JewelleryItem, 'material' | 'purity' | 'metalBaseForDiamond' | 'metalPurityForDiamond'>,
  rates: MetalRateRecord[]
): MetalRateRecord | undefined {
  const targetMaterial: 'Gold' | 'Silver' | 'Platinum' =
    item.material === 'Diamond' ? item.metalBaseForDiamond ?? 'Platinum' : item.material;

  const targetPurity =
    item.material === 'Diamond'
      ? item.metalPurityForDiamond ?? (targetMaterial === 'Gold' ? '18K' : '950')
      : item.purity;

  const matching = rates
    .filter(
      (r) =>
        r.material === targetMaterial &&
        r.purity.trim().toLowerCase() === targetPurity.trim().toLowerCase()
    )
    .sort((a, b) => new Date(b.effectiveDate).getTime() - new Date(a.effectiveDate).getTime());

  if (matching.length > 0) return matching[0];

  // Fallback to most recent rate for that same metal material if purity label differs slightly
  const sameMaterial = rates
    .filter((r) => r.material === targetMaterial)
    .sort((a, b) => new Date(b.effectiveDate).getTime() - new Date(a.effectiveDate).getTime());

  return sameMaterial[0];
}

/**
 * Find the latest configured per-carat diamond benchmark rate, if present.
 */
export function findLatestDiamondCaratRate(rates: MetalRateRecord[]): MetalRateRecord | undefined {
  return rates
    .filter((r) => r.material === 'Diamond')
    .sort((a, b) => new Date(b.effectiveDate).getTime() - new Date(a.effectiveDate).getTime())[0];
}

/**
 * Calculate transparent, deterministic jewellery price estimate on the backend.
 * Never allows diamond weight to be double-counted as metal weight.
 */
export function calculateJewelleryPrice(
  item: JewelleryItem,
  rates: MetalRateRecord[],
  settings: BusinessSettings
): PriceBreakdown {
  const metalRateRecord = findApplicableMetalRate(item, rates);
  if (!metalRateRecord) {
    throw new Error(`No metal rate configured for ${item.material} (${item.purity}).`);
  }

  const netMetalWeight = Math.max(0, Number(item.netMetalWeightGrams) || 0);
  const metalValue = roundCurrency(netMetalWeight * metalRateRecord.ratePerUnit);

  const wastagePercentage = Math.max(0, Number(item.wastagePercentage) || 0);
  const wastageCharge = roundCurrency(metalValue * (wastagePercentage / 100));

  const makingInput = Math.max(0, Number(item.makingChargeValue) || 0);
  let makingCharges = 0;
  if (item.makingChargeType === 'per_gram') {
    makingCharges = roundCurrency(netMetalWeight * makingInput);
  } else if (item.makingChargeType === 'percentage') {
    makingCharges = roundCurrency(metalValue * (makingInput / 100));
  } else {
    makingCharges = roundCurrency(makingInput);
  }

  // For Diamond jewellery, use stored stoneValue; if 0 and diamond carat + carat rate exist, compute from rate
  let stoneValue = Math.max(0, Number(item.stoneValue) || 0);
  if (
    item.material === 'Diamond' &&
    stoneValue === 0 &&
    item.diamondDetails?.carat &&
    item.diamondDetails.carat > 0
  ) {
    const diamondRate = findLatestDiamondCaratRate(rates);
    if (diamondRate) {
      stoneValue = roundCurrency(item.diamondDetails.carat * diamondRate.ratePerUnit);
    }
  }
  stoneValue = roundCurrency(stoneValue);

  const taxableAmount = roundCurrency(metalValue + wastageCharge + makingCharges + stoneValue);
  const taxPercentage = Math.max(0, Number(settings.taxPercentage) || 0);
  const taxAmount = roundCurrency(taxableAmount * (taxPercentage / 100));
  const estimatedTotal = roundCurrency(taxableAmount + taxAmount);

  return {
    designId: item.designId,
    jewelleryName: item.name,
    material: item.material,
    purity: item.purity,
    rateUsedPerUnit: metalRateRecord.ratePerUnit,
    rateUnit: metalRateRecord.unit,
    rateEffectiveDate: metalRateRecord.effectiveDate,
    netMetalWeightGrams: netMetalWeight,
    diamondCarat: item.diamondDetails?.carat,
    metalValue,
    wastagePercentage,
    wastageCharge,
    makingChargeType: item.makingChargeType,
    makingChargeInput: makingInput,
    makingCharges,
    stoneValue,
    taxableAmount,
    taxPercentage,
    taxAmount,
    estimatedTotal,
    disclaimer: settings.priceDisclaimer,
    calculatedAt: new Date().toISOString(),
  };
}

/**
 * Filter and sort available jewellery items based on material, category,
 * and weight/carat tolerance. Items are always sorted by closeness to target.
 */
export function filterAndSortDesigns(
  items: JewelleryItem[],
  params: {
    material?: MaterialType;
    category?: string;
    preferredWeight?: number;
    minWeight?: number;
    maxWeight?: number;
    preferredCarat?: number;
    minCarat?: number;
    maxCarat?: number;
    purity?: string;
    search?: string;
    weightToleranceGrams: number;
    diamondCaratTolerance: number;
    includeUnavailable?: boolean;
  }
): DiscoveryMatch[] {
  const query = params.search?.trim().toLowerCase() ?? '';

  const filtered: DiscoveryMatch[] = [];

  for (const item of items) {
    if (item.isArchived) continue;
    if (!params.includeUnavailable && (!item.isAvailable || item.quantity <= 0)) continue;

    if (params.material && item.material !== params.material) continue;
    if (params.category && item.category !== params.category) continue;
    if (params.purity && item.purity.toLowerCase() !== params.purity.toLowerCase()) continue;

    if (query) {
      const hay = [
        item.designId,
        item.name,
        item.material,
        item.category,
        item.purity,
        item.description,
        ...(item.tags ?? []),
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(query)) continue;
    }

    let weightDelta: number | undefined;
    let caratDelta: number | undefined;
    let closenessScore: number | undefined;

    if (params.material === 'Diamond' || params.preferredCarat !== undefined) {
      const itemCarat = item.diamondDetails?.carat ?? 0;
      if (params.preferredCarat !== undefined && Number.isFinite(params.preferredCarat)) {
        const tol = Math.max(0.05, params.diamondCaratTolerance);
        const diff = Math.abs(itemCarat - params.preferredCarat);
        if (itemCarat === 0 || diff > tol + 1e-6) continue;
        caratDelta = Math.round(diff * 100) / 100;
        closenessScore = diff;
      }
      if (params.minCarat !== undefined && itemCarat < params.minCarat) continue;
      if (params.maxCarat !== undefined && itemCarat > params.maxCarat) continue;
    } else if (params.preferredWeight !== undefined && Number.isFinite(params.preferredWeight)) {
      const tol = Math.max(0.1, params.weightToleranceGrams);
      const diff = Math.abs(item.netMetalWeightGrams - params.preferredWeight);
      if (diff > tol + 1e-6) continue;
      weightDelta = Math.round(diff * 100) / 100;
      closenessScore = diff;
    }

    if (params.minWeight !== undefined && item.netMetalWeightGrams < params.minWeight) continue;
    if (params.maxWeight !== undefined && item.netMetalWeightGrams > params.maxWeight) continue;

    filtered.push({
      ...item,
      weightDelta,
      caratDelta,
      closenessScore,
    });
  }

  filtered.sort((a, b) => {
    if (a.closenessScore !== undefined && b.closenessScore !== undefined) {
      if (a.closenessScore !== b.closenessScore) return a.closenessScore - b.closenessScore;
    }
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  return filtered;
}

/**
 * Validate whether a Design ID matches customer selection criteria.
 */
export function validateDesignIdSelection(
  item: JewelleryItem | undefined,
  criteria: {
    material?: MaterialType;
    category?: string;
    preferredWeight?: number;
    preferredCarat?: number;
    weightToleranceGrams: number;
    diamondCaratTolerance: number;
  }
): { valid: boolean; reason?: string } {
  if (!item || item.isArchived) {
    return { valid: false, reason: 'Design ID was not found in our catalogue.' };
  }
  if (!item.isAvailable || item.quantity <= 0) {
    return {
      valid: false,
      reason: `Design ${item.designId} is currently out of stock and unavailable for estimation.`,
    };
  }
  if (criteria.material && item.material !== criteria.material) {
    return {
      valid: false,
      reason: `Design ${item.designId} belongs to ${item.material}, not the selected material (${criteria.material}).`,
    };
  }
  if (criteria.category && item.category !== criteria.category) {
    return {
      valid: false,
      reason: `Design ${item.designId} is in ${item.category}, not ${criteria.category}.`,
    };
  }
  if (
    criteria.material === 'Diamond' &&
    criteria.preferredCarat !== undefined &&
    Number.isFinite(criteria.preferredCarat)
  ) {
    const carat = item.diamondDetails?.carat ?? 0;
    const diff = Math.abs(carat - criteria.preferredCarat);
    if (diff > criteria.diamondCaratTolerance + 1e-6) {
      return {
        valid: false,
        reason: `Design ${item.designId} (${carat} ct) falls outside your ${criteria.preferredCarat} ± ${criteria.diamondCaratTolerance} ct range.`,
      };
    }
  } else if (
    criteria.preferredWeight !== undefined &&
    Number.isFinite(criteria.preferredWeight)
  ) {
    const diff = Math.abs(item.netMetalWeightGrams - criteria.preferredWeight);
    if (diff > criteria.weightToleranceGrams + 1e-6) {
      return {
        valid: false,
        reason: `Design ${item.designId} (${item.netMetalWeightGrams}g) falls outside your ${criteria.preferredWeight} ± ${criteria.weightToleranceGrams}g range.`,
      };
    }
  }

  return { valid: true };
}
