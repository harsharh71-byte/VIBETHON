import { Router } from 'express';
import type { JewelleryCategory, MaterialType } from '../../shared/types.ts';
import { db } from '../db/database.ts';
import { requireAuth, requirePermission } from '../middleware/auth.ts';
import { buildDashboardAnalytics } from '../utils/analytics.ts';
import { calculateJewelleryPrice } from '../utils/pricing.ts';

const router = Router();

router.get('/dashboard', requireAuth, requirePermission('dashboard.view'), async (req, res, next) => {
  try {
    const [items, rates, history, settings, invoices, purchases, expenses] = await Promise.all([
      db.listJewellery(),
      db.getLatestRates(),
      db.listHistory(undefined, 20),
      db.getSettings(),
      db.listInvoices(),
      db.listPurchases(),
      db.listExpenses(),
    ]);

    const material =
      typeof req.query.material === 'string' && req.query.material
        ? (req.query.material as MaterialType)
        : undefined;
    const category =
      typeof req.query.category === 'string' && req.query.category
        ? (req.query.category as JewelleryCategory)
        : undefined;
    const startDate = typeof req.query.startDate === 'string' && req.query.startDate ? req.query.startDate : undefined;
    const endDate = typeof req.query.endDate === 'string' && req.query.endDate ? req.query.endDate : undefined;

    const analytics = buildDashboardAnalytics(
      items,
      rates,
      history,
      settings,
      { material, category, startDate, endDate },
      { invoices, purchases, expenses }
    );
    res.json(analytics);
  } catch (err) {
    next(err);
  }
});

router.get('/quotes', requireAuth, requirePermission('reports.view'), async (_req, res, next) => {
  try {
    const quotes = await db.listQuotes(50);
    res.json({ quotes });
  } catch (err) {
    next(err);
  }
});

router.get('/export-csv', requireAuth, requirePermission('reports.view'), async (_req, res, next) => {
  try {
    const [items, rates, settings] = await Promise.all([
      db.listJewellery(),
      db.getLatestRates(),
      db.getSettings(),
    ]);

    const escapeCsv = (val: unknown): string => {
      const str = String(val ?? '');
      if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const headers = [
      'Design ID',
      'Name',
      'HSN',
      'Material',
      'Category',
      'Purity',
      'Gross Weight (g)',
      'Stone Weight (g)',
      'Net Metal Weight (g)',
      'Diamond Carat',
      'Quantity',
      'Availability',
      'Estimated Unit Price',
      'Updated At',
    ];

    const rows = items
      .filter((i) => !i.isArchived)
      .map((item) => {
        let est = 0;
        try {
          est = calculateJewelleryPrice(item, rates, settings).estimatedTotal;
        } catch {
          est = 0;
        }
        return [
          item.designId,
          item.name,
          item.hsnCode || '7113',
          item.material,
          item.category,
          item.purity,
          item.grossWeightGrams,
          item.stoneWeightGrams,
          item.netMetalWeightGrams,
          item.diamondDetails?.carat ?? '',
          item.quantity,
          item.isAvailable && item.quantity > 0 ? 'Available' : 'Out of Stock',
          est,
          item.updatedAt,
        ]
          .map(escapeCsv)
          .join(',');
      });

    // Prefix UTF-8 BOM so Microsoft Excel opens Rupee/Unicode characters cleanly
    const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="aurelia-inventory-report.csv"');
    res.send(csv);
  } catch (err) {
    next(err);
  }
});

export default router;
