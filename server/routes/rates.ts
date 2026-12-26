import { Router } from 'express';
import { db } from '../db/database.ts';
import { recordAudit, requireAuth, requirePermission, type AuthenticatedRequest } from '../middleware/auth.ts';
import { UpdateRateSchema, UpdateSettingsSchema } from '../utils/validation.ts';

const router = Router();

// Public: latest rates for transparent customer estimation
router.get('/rates', async (_req, res, next) => {
  try {
    const latest = await db.getLatestRates();
    res.json({
      rates: latest,
      liveApiConfigured: Boolean(process.env.GOLD_RATE_API_URL?.trim()),
    });
  } catch (err) {
    next(err);
  }
});

// Full rate change history
router.get('/rates/history', requireAuth, requirePermission('rates.manage'), async (_req, res, next) => {
  try {
    const history = await db.listRates();
    res.json({ rates: history });
  } catch (err) {
    next(err);
  }
});

// Append new manual metal rate while preserving historical rate records
router.post('/rates', requireAuth, requirePermission('rates.manage'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = UpdateRateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid rate details.' });
      return;
    }

    const unit = parsed.data.unit ?? (parsed.data.material === 'Diamond' ? 'carat' : 'gram');
    const created = await db.addRate({
      material: parsed.data.material,
      purity: parsed.data.purity,
      ratePerUnit: parsed.data.ratePerUnit,
      unit,
      source: 'manual',
      updatedBy: req.user?.name || 'Administrator',
      notes: parsed.data.notes || 'Manual daily rate update',
    });

    await recordAudit(
      req,
      'rate.updated',
      'MetalRate',
      `Updated ${created.material} ${created.purity} rate to ${created.ratePerUnit}/${created.unit}`,
      created.id
    );
    res.status(201).json({ rate: created });
  } catch (err) {
    next(err);
  }
});

// Optional live Gold Rate API sync hook (never fabricates rates if unset or failing)
router.post(
  '/rates/fetch-live',
  requireAuth,
  requirePermission('rates.manage'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const apiUrl = process.env.GOLD_RATE_API_URL?.trim();
      if (!apiUrl) {
        res.status(503).json({
          error:
            'Live Gold Rate API is not configured yet. Set GOLD_RATE_API_URL (and optional GOLD_RATE_API_KEY) on the server, or continue using daily manual updates.',
        });
        return;
      }

      const headers: Record<string, string> = { Accept: 'application/json' };
      const apiKey = process.env.GOLD_RATE_API_KEY?.trim();
      if (apiKey) headers['x-access-token'] = apiKey;

      const response = await fetch(apiUrl, { headers });
      if (!response.ok) {
        res.status(502).json({
          error: `Live gold rate provider returned HTTP ${response.status}. Please enter rates manually.`,
        });
        return;
      }

      const payload = (await response.json()) as Record<string, any>;
      // Support common response shapes (price_gram_24k / price_gram_22k / price_gram_18k)
      const candidates: Array<{ purity: string; value: number }> = [];
      if (Number(payload.price_gram_24k) > 0) candidates.push({ purity: '24K', value: Number(payload.price_gram_24k) });
      if (Number(payload.price_gram_22k) > 0) candidates.push({ purity: '22K', value: Number(payload.price_gram_22k) });
      if (Number(payload.price_gram_18k) > 0) candidates.push({ purity: '18K', value: Number(payload.price_gram_18k) });

      if (candidates.length === 0) {
        res.status(422).json({
          error:
            'Live rate API responded, but did not include price_gram_24k/22k/18k fields. Update rates manually.',
        });
        return;
      }

      const added = [];
      for (const c of candidates) {
        const rec = await db.addRate({
          material: 'Gold',
          purity: c.purity,
          ratePerUnit: Math.round(c.value * 100) / 100,
          unit: 'gram',
          source: 'api',
          updatedBy: req.user?.name || 'Live Rate Sync',
          notes: 'Synced from GOLD_RATE_API_URL',
        });
        added.push(rec);
      }

      await recordAudit(
        req,
        'rate.synced',
        'MetalRate',
        `Synced ${added.length} gold rates from live API`
      );
      res.json({ rates: added });
    } catch (err) {
      next(err);
    }
  }
);

// Public: non-sensitive store configuration (currency, GST rate, tolerances, disclaimers)
router.get('/settings', async (_req, res, next) => {
  try {
    const settings = await db.getSettings();
    const materials = await db.listMaterials();
    const categories = await db.listCategories();
    res.json({ settings, materials, categories });
  } catch (err) {
    next(err);
  }
});

// Update store GST, business info, bank/UPI & tolerance settings
router.put('/settings', requireAuth, requirePermission('settings.manage'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = UpdateSettingsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid settings payload.' });
      return;
    }
    const updated = await db.updateSettings(parsed.data);
    await recordAudit(
      req,
      'settings.updated',
      'BusinessSettings',
      `Updated business/GST settings (GST ${updated.taxPercentage}%, GSTIN ${updated.gstin})`
    );
    res.json({ settings: updated });
  } catch (err) {
    next(err);
  }
});

export default router;
