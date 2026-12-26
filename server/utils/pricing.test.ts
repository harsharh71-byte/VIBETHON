import assert from 'node:assert/strict';
import test from 'node:test';
import {
  SEED_JEWELLERY,
  SEED_RATES,
  SEED_SETTINGS,
} from '../db/seedData';
import { buildDashboardAnalytics } from './analytics';
import {
  calculateJewelleryPrice,
  filterAndSortDesigns,
  validateDesignIdSelection,
} from './pricing';
import { isSafeImageUrl } from './validation';

test('calculates gold jewellery price breakdown with per-gram making charge accurately', () => {
  const necklace = SEED_JEWELLERY.find((i) => i.designId === 'AUR-G-102')!;
  const breakdown = calculateJewelleryPrice(necklace, SEED_RATES, SEED_SETTINGS);

  // 22.8g * 7200 = 164160
  assert.equal(breakdown.metalValue, 164160);
  // wastage 8.5% of 164160 = 13953.6
  assert.equal(breakdown.wastageCharge, 13953.6);
  // making 22.8 * 620 = 14136
  assert.equal(breakdown.makingCharges, 14136);
  assert.equal(breakdown.stoneValue, 0);
  assert.equal(breakdown.taxableAmount, 192249.6);
  // 3% tax on 192249.6 = 5767.49
  assert.equal(breakdown.taxAmount, 5767.49);
  assert.equal(breakdown.estimatedTotal, 198017.09);
});

test('calculates diamond jewellery without double-counting diamond weight as metal weight', () => {
  const solitaire = SEED_JEWELLERY.find((i) => i.designId === 'AUR-D-401')!;
  const breakdown = calculateJewelleryPrice(solitaire, SEED_RATES, SEED_SETTINGS);

  // Uses netMetalWeightGrams (4.1g) * Pt950 rate (3350) = 13735
  assert.equal(breakdown.metalValue, 13735);
  assert.equal(breakdown.stoneValue, 385000);
  assert.equal(breakdown.diamondCarat, 2.0);
  assert.equal(breakdown.makingCharges, 18500);
  assert.ok(breakdown.estimatedTotal > breakdown.stoneValue + breakdown.metalValue);
});

test('filters gold necklaces within ±4g tolerance and sorts by closeness', () => {
  const results = filterAndSortDesigns(SEED_JEWELLERY, {
    material: 'Gold',
    category: 'Necklaces',
    preferredWeight: 20,
    weightToleranceGrams: 4,
    diamondCaratTolerance: 0.5,
  });

  // Matches 19.2g (delta 0.8) and 22.8g (delta 2.8); excludes 52.0g
  assert.equal(results.length, 2);
  assert.equal(results[0].designId, 'AUR-G-103');
  assert.equal(results[1].designId, 'AUR-G-102');
});

test('filters diamond pieces within ±0.5 carat tolerance', () => {
  const results = filterAndSortDesigns(SEED_JEWELLERY, {
    material: 'Diamond',
    preferredCarat: 2.0,
    weightToleranceGrams: 4,
    diamondCaratTolerance: 0.5,
  });

  // Matches 2.0 ct and 1.6 ct; excludes 1.2 ct
  assert.equal(results.length, 2);
  assert.equal(results[0].designId, 'AUR-D-401');
  assert.equal(results[1].designId, 'AUR-D-402');
});

test('excludes unavailable zero-quantity items from customer discovery by default', () => {
  const results = filterAndSortDesigns(SEED_JEWELLERY, {
    material: 'Gold',
    category: 'Earrings',
    weightToleranceGrams: 4,
    diamondCaratTolerance: 0.5,
  });
  assert.equal(results.length, 0);
});

test('validates Design ID against material, availability, and weight criteria', () => {
  const goldNecklace = SEED_JEWELLERY.find((i) => i.designId === 'AUR-G-102')!;
  const oosEarrings = SEED_JEWELLERY.find((i) => i.designId === 'AUR-G-110')!;

  assert.equal(
    validateDesignIdSelection(goldNecklace, {
      material: 'Gold',
      category: 'Necklaces',
      preferredWeight: 20,
      weightToleranceGrams: 4,
      diamondCaratTolerance: 0.5,
    }).valid,
    true
  );

  assert.equal(
    validateDesignIdSelection(goldNecklace, {
      material: 'Silver',
      weightToleranceGrams: 4,
      diamondCaratTolerance: 0.5,
    }).valid,
    false
  );

  assert.equal(
    validateDesignIdSelection(oosEarrings, {
      material: 'Gold',
      weightToleranceGrams: 4,
      diamondCaratTolerance: 0.5,
    }).valid,
    false
  );
});

test('aggregates dashboard analytics accurately from seeded inventory', () => {
  const analytics = buildDashboardAnalytics(SEED_JEWELLERY, SEED_RATES, [], SEED_SETTINGS);
  assert.equal(analytics.summary.totalDesigns, SEED_JEWELLERY.length);
  assert.equal(analytics.summary.outOfStockDesigns, 1);
  assert.ok(analytics.summary.estimatedInventoryValue > 0);
  assert.equal(analytics.materialDistribution.length, 4);
});

test('rejects unsafe javascript: or data: image URLs', () => {
  assert.equal(isSafeImageUrl('/uploads/item.jpg'), true);
  assert.equal(isSafeImageUrl('https://res.cloudinary.com/demo/image.jpg'), true);
  assert.equal(isSafeImageUrl('javascript:alert(1)'), false);
  assert.equal(isSafeImageUrl('data:text/html,<script>alert(1)</script>'), false);
});
