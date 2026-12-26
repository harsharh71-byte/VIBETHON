import { Router } from 'express';
import { db } from '../db/database.ts';
import { requireAuth, requirePermission } from '../middleware/auth.ts';
import {
  generateAdminBusinessInsights,
  generateGroundedRecommendation,
  parseNaturalLanguageDiscovery,
} from '../services/geminiService.ts';
import { buildDashboardAnalytics } from '../utils/analytics.ts';
import { filterAndSortDesigns } from '../utils/pricing.ts';
import { AiDiscoverSchema, AiInsightsSchema } from '../utils/validation.ts';

const router = Router();

/**
 * Customer AI Feature 1 & 2:
 * Uses Gemini to parse natural language into structured filters, then queries
 * actual persisted database records and produces a grounded curator note.
 */
router.post('/discover', async (req, res, next) => {
  try {
    const parsed = AiDiscoverSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Please describe the jewellery you are seeking.' });
      return;
    }

    const aiFilters = await parseNaturalLanguageDiscovery(parsed.data.query);
    const [items, settings] = await Promise.all([db.listJewellery(), db.getSettings()]);

    let matches = filterAndSortDesigns(items, {
      material: aiFilters.material,
      category: aiFilters.category,
      preferredWeight: aiFilters.preferredWeight,
      minWeight: aiFilters.minWeight,
      maxWeight: aiFilters.maxWeight,
      preferredCarat: aiFilters.preferredCarat,
      minCarat: aiFilters.minCarat,
      maxCarat: aiFilters.maxCarat,
      purity: aiFilters.purity,
      weightToleranceGrams: settings.weightToleranceGrams,
      diamondCaratTolerance: settings.diamondCaratTolerance,
    });

    // If strict weight + keyword narrowed to empty, retry using material + category + range without preferred center
    if (matches.length === 0 && (aiFilters.preferredWeight || aiFilters.preferredCarat)) {
      matches = filterAndSortDesigns(items, {
        material: aiFilters.material,
        category: aiFilters.category,
        maxWeight: aiFilters.maxWeight,
        minWeight: aiFilters.minWeight,
        maxCarat: aiFilters.maxCarat,
        minCarat: aiFilters.minCarat,
        weightToleranceGrams: settings.weightToleranceGrams,
        diamondCaratTolerance: settings.diamondCaratTolerance,
      });
    }

    // Score subtle keyword relevance across returned real DB matches (e.g., "lightweight", "daily wear")
    if (aiFilters.keywords && aiFilters.keywords.length > 0 && matches.length > 1) {
      const kws = aiFilters.keywords.map((k) => k.toLowerCase());
      matches = [...matches].sort((a, b) => {
        const hayA = `${a.name} ${a.description} ${a.tags.join(' ')}`.toLowerCase();
        const hayB = `${b.name} ${b.description} ${b.tags.join(' ')}`.toLowerCase();
        const scoreA = kws.reduce((acc, k) => acc + (hayA.includes(k) ? 1 : 0), 0);
        const scoreB = kws.reduce((acc, k) => acc + (hayB.includes(k) ? 1 : 0), 0);
        return scoreB - scoreA;
      });
    }

    const recommendation = await generateGroundedRecommendation(parsed.data.query, matches);

    res.json({
      filters: aiFilters,
      matches,
      recommendation,
      isAiSuggestion: true,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * Admin AI Feature 3 & 4:
 * Strictly protected behind requireAuth + requireAdmin.
 * Supplies aggregated database metrics to Gemini for executive insights.
 */
router.post('/insights', requireAuth, requirePermission('ai.insights'), async (req, res, next) => {
  try {
    const parsed = AiInsightsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Please enter an inventory question.' });
      return;
    }

    const [items, rates, history, settings, invoices, purchases, expenses] = await Promise.all([
      db.listJewellery(),
      db.getLatestRates(),
      db.listHistory(undefined, 25),
      db.getSettings(),
      db.listInvoices(),
      db.listPurchases(),
      db.listExpenses(),
    ]);

    const analytics = buildDashboardAnalytics(items, rates, history, settings, undefined, {
      invoices,
      purchases,
      expenses,
    });
    const answer = await generateAdminBusinessInsights(parsed.data.question, analytics, settings.currencyCode);

    res.json({
      question: parsed.data.question,
      answer,
      dataSnapshotAt: new Date().toISOString(),
      sourceNote: 'Generated from authorized live database aggregates. AI suggestions do not alter inventory or rates.',
    });
  } catch (err) {
    next(err);
  }
});

export default router;
