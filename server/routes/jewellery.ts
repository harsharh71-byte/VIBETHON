import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import multer from 'multer';
import type { MaterialType } from '../../shared/types.ts';
import { db } from '../db/database.ts';
import {
  optionalAuth,
  requireAuth,
  requirePermission,
  type AuthenticatedRequest,
} from '../middleware/auth.ts';
import {
  calculateJewelleryPrice,
  filterAndSortDesigns,
  findApplicableMetalRate,
  validateDesignIdSelection,
} from '../utils/pricing.ts';
import {
  AdjustStockSchema,
  CreateJewellerySchema,
  isSafeImageUrl,
  UpdateJewellerySchema,
  ValidateDesignSchema,
} from '../utils/validation.ts';

const router = Router();

const UPLOAD_DIR = path.resolve(process.cwd(), 'server', 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const ALLOWED_MIME: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = ALLOWED_MIME[file.mimetype] || '.jpg';
    cb(null, `jwl-${crypto.randomUUID()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 3 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME[file.mimetype]) {
      cb(new Error('Only JPEG, PNG, or WebP images up to 3 MB are allowed.'));
      return;
    }
    cb(null, true);
  },
});

// Public discovery & filtered catalogue
router.get('/', async (req, res, next) => {
  try {
    const [items, settings] = await Promise.all([db.listJewellery(), db.getSettings()]);
    const material = typeof req.query.material === 'string' && req.query.material ? (req.query.material as MaterialType) : undefined;
    const category = typeof req.query.category === 'string' && req.query.category ? req.query.category : undefined;
    const purity = typeof req.query.purity === 'string' && req.query.purity ? req.query.purity : undefined;
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const includeUnavailable = req.query.includeUnavailable === 'true';

    const preferredWeight =
      typeof req.query.preferredWeight === 'string' && req.query.preferredWeight.trim() !== ''
        ? Number(req.query.preferredWeight)
        : undefined;
    const preferredCarat =
      typeof req.query.preferredCarat === 'string' && req.query.preferredCarat.trim() !== ''
        ? Number(req.query.preferredCarat)
        : undefined;

    const results = filterAndSortDesigns(items, {
      material,
      category,
      purity,
      search,
      preferredWeight: preferredWeight !== undefined && Number.isFinite(preferredWeight) ? preferredWeight : undefined,
      preferredCarat: preferredCarat !== undefined && Number.isFinite(preferredCarat) ? preferredCarat : undefined,
      weightToleranceGrams: settings.weightToleranceGrams,
      diamondCaratTolerance: settings.diamondCaratTolerance,
      includeUnavailable,
    });

    res.json({
      items: results,
      tolerance: {
        weightGrams: settings.weightToleranceGrams,
        diamondCarats: settings.diamondCaratTolerance,
      },
    });
  } catch (err) {
    next(err);
  }
});

// Admin: full inventory list including unavailable & archived
router.get('/admin/all', requireAuth, requirePermission('inventory.view'), async (_req, res, next) => {
  try {
    const items = await db.listJewellery();
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

// Public: compare multiple Design IDs side-by-side with live backend price estimates
router.get('/compare', async (req, res, next) => {
  try {
    const idsRaw = typeof req.query.ids === 'string' ? req.query.ids : '';
    const designIds = idsRaw
      .split(',')
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean)
      .slice(0, 4);

    if (designIds.length === 0) {
      res.json({ comparisons: [] });
      return;
    }

    const [rates, settings] = await Promise.all([db.getLatestRates(), db.getSettings()]);
    const comparisons = [];
    for (const dId of designIds) {
      const item = await db.findJewelleryByDesignId(dId);
      if (!item || item.isArchived || !item.isAvailable || item.quantity <= 0) continue;
      try {
        const estimate = calculateJewelleryPrice(item, rates, settings);
        comparisons.push({ item, estimate });
      } catch {
        comparisons.push({ item, estimate: null });
      }
    }
    res.json({ comparisons });
  } catch (err) {
    next(err);
  }
});

// Public: validate a Design ID against customer criteria and return backend price breakdown
router.post('/validate-design', optionalAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = ValidateDesignSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid Design ID query.' });
      return;
    }

    const [item, rates, settings] = await Promise.all([
      db.findJewelleryByDesignId(parsed.data.designId),
      db.getLatestRates(),
      db.getSettings(),
    ]);

    const validation = validateDesignIdSelection(item, {
      material: parsed.data.material,
      category: parsed.data.category,
      preferredWeight: parsed.data.preferredWeight,
      preferredCarat: parsed.data.preferredCarat,
      weightToleranceGrams: settings.weightToleranceGrams,
      diamondCaratTolerance: settings.diamondCaratTolerance,
    });

    if (!validation.valid || !item) {
      res.status(400).json({ valid: false, error: validation.reason });
      return;
    }

    const breakdown = calculateJewelleryPrice(item, rates, settings);
    const rateUsed = findApplicableMetalRate(item, rates);

    if (parsed.data.saveQuote) {
      await db.saveQuote({
        ...breakdown,
        jewelleryId: item.id,
        rateSnapshotId: rateUsed?.id,
      });
    }

    res.json({
      valid: true,
      item,
      estimate: breakdown,
      instruction: settings.customerInstruction,
    });
  } catch (err) {
    next(err);
  }
});

// Admin: upload product image
router.post(
  '/upload-image',
  requireAuth,
  requirePermission('inventory.manage'),
  upload.single('image'),
  (req, res) => {
    if (!req.file) {
      res.status(400).json({ error: 'Please attach an image file (JPEG, PNG, or WebP).' });
      return;
    }
    const imageUrl = `/uploads/${req.file.filename}`;
    res.status(201).json({ imageUrl });
  }
);

// Public: inventory history lookup (admin only)
router.get('/history/logs', requireAuth, requirePermission('inventory.view'), async (req, res, next) => {
  try {
    const jewelleryId = typeof req.query.jewelleryId === 'string' ? req.query.jewelleryId : undefined;
    const history = await db.listHistory(jewelleryId, 150);
    res.json({ history });
  } catch (err) {
    next(err);
  }
});

// Public: single design detail by Design ID or record ID
router.get('/:idOrDesignId', async (req, res, next) => {
  try {
    const key = req.params.idOrDesignId;
    let item = await db.findJewelleryByDesignId(key);
    if (!item) item = await db.findJewelleryById(key);
    if (!item || item.isArchived) {
      res.status(404).json({ error: 'Jewellery design not found.' });
      return;
    }
    const [rates, settings] = await Promise.all([db.getLatestRates(), db.getSettings()]);
    let estimate = null;
    if (item.isAvailable && item.quantity > 0) {
      try {
        estimate = calculateJewelleryPrice(item, rates, settings);
      } catch {
        estimate = null;
      }
    }
    res.json({
      item,
      estimate,
      instruction: settings.customerInstruction,
      disclaimer: settings.priceDisclaimer,
    });
  } catch (err) {
    next(err);
  }
});

// Admin: create new design
router.post('/', requireAuth, requirePermission('inventory.manage'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = CreateJewellerySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid jewellery details.' });
      return;
    }
    if (!isSafeImageUrl(parsed.data.imageUrl || '')) {
      res.status(400).json({ error: 'Image URL must be a relative path or http(s) URL.' });
      return;
    }

    const created = await db.createJewellery(
      {
        ...parsed.data,
        imageUrl: parsed.data.imageUrl || '',
        isAvailable: parsed.data.quantity > 0 ? (parsed.data.isAvailable ?? true) : false,
      },
      req.user?.name || 'Administrator'
    );
    res.status(201).json({ item: created });
  } catch (err) {
    next(err);
  }
});

// Admin: update design
router.put('/:id', requireAuth, requirePermission('inventory.manage'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = UpdateJewellerySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid update payload.' });
      return;
    }
    if (parsed.data.imageUrl !== undefined && !isSafeImageUrl(parsed.data.imageUrl)) {
      res.status(400).json({ error: 'Image URL must be a relative path or http(s) URL.' });
      return;
    }
    const updated = await db.updateJewellery(
      req.params.id,
      parsed.data,
      req.user?.name || 'Administrator',
      'Design details updated'
    );
    if (!updated) {
      res.status(404).json({ error: 'Jewellery design not found.' });
      return;
    }
    res.json({ item: updated });
  } catch (err) {
    next(err);
  }
});

// Admin: quick stock adjustment
router.patch('/:id/stock', requireAuth, requirePermission('inventory.manage'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = AdjustStockSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid stock quantity.' });
      return;
    }
    const updated = await db.updateJewellery(
      req.params.id,
      {
        quantity: parsed.data.quantity,
        isAvailable: parsed.data.quantity > 0,
      },
      req.user?.name || 'Administrator',
      parsed.data.note || `Stock updated to ${parsed.data.quantity}`,
      'stock_adjusted'
    );
    if (!updated) {
      res.status(404).json({ error: 'Jewellery design not found.' });
      return;
    }
    res.json({ item: updated });
  } catch (err) {
    next(err);
  }
});

// Admin: archive / restore design
router.patch('/:id/archive', requireAuth, requirePermission('inventory.manage'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const archived = Boolean(req.body?.archived);
    const updated = await db.updateJewellery(
      req.params.id,
      { isArchived: archived, isAvailable: archived ? false : undefined },
      req.user?.name || 'Administrator',
      archived ? 'Design archived' : 'Design restored from archive',
      archived ? 'archived' : 'restored'
    );
    if (!updated) {
      res.status(404).json({ error: 'Jewellery design not found.' });
      return;
    }
    res.json({ item: updated });
  } catch (err) {
    next(err);
  }
});

// Admin: delete design (safeguard archives instead if historical quotes exist)
router.delete('/:id', requireAuth, requirePermission('inventory.manage'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const result = await db.deleteJewellery(req.params.id, req.user?.name || 'Administrator');
    if (!result.deleted && !result.archivedInstead) {
      res.status(404).json({ error: 'Jewellery design not found.' });
      return;
    }
    res.json(result);
  } catch (err) {
    next(err);
  }
});

export default router;
