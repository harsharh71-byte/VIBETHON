import { Router } from 'express';
import { db } from '../db/database.ts';
import { recordAudit, requireAuth, requirePermission, type AuthenticatedRequest } from '../middleware/auth.ts';
import { computeSupplierLedger } from '../utils/accounting.ts';
import { SupplierUpsertSchema } from '../utils/validation.ts';

const router = Router();

router.get('/', requireAuth, requirePermission('suppliers.manage'), async (_req, res, next) => {
  try {
    const [suppliers, purchases, payments] = await Promise.all([
      db.listSuppliers(),
      db.listPurchases(),
      db.listPayments(),
    ]);

    const enriched = suppliers.map((supplier) => {
      const ledger = computeSupplierLedger(supplier.id, purchases, payments);
      const count = purchases.filter((p) => p.supplierId === supplier.id).length;
      return {
        ...supplier,
        totalPurchased: ledger.totalPurchased,
        totalPaid: ledger.totalPaid,
        outstandingBalance: ledger.closingBalance,
        purchaseCount: count,
      };
    });

    res.json({ suppliers: enriched });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAuth, requirePermission('suppliers.manage'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = SupplierUpsertSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid supplier details.' });
      return;
    }

    const created = await db.createSupplier({
      name: parsed.data.name,
      contactPerson: parsed.data.contactPerson,
      phone: parsed.data.phone,
      email: parsed.data.email || '',
      address: parsed.data.address,
      gstin: parsed.data.gstin,
      stateName: parsed.data.stateName,
      stateCode: parsed.data.stateCode,
      notes: parsed.data.notes,
    });

    await recordAudit(
      req,
      'supplier.created',
      'Supplier',
      `Added supplier ${created.name} (${created.supplierId})`,
      created.id
    );
    res.status(201).json({ supplier: created });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', requireAuth, requirePermission('suppliers.manage'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = SupplierUpsertSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid supplier update.' });
      return;
    }

    const updated = await db.updateSupplier(String(req.params.id), parsed.data);
    if (!updated) {
      res.status(404).json({ error: 'Supplier not found.' });
      return;
    }

    await recordAudit(
      req,
      'supplier.updated',
      'Supplier',
      `Updated supplier ${updated.name} (${updated.supplierId})`,
      updated.id
    );
    res.json({ supplier: updated });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/ledger', requireAuth, requirePermission('suppliers.manage'), async (req, res, next) => {
  try {
    const supplierId = String(req.params.id);
    const supplier = await db.findSupplierById(supplierId);
    if (!supplier) {
      res.status(404).json({ error: 'Supplier not found.' });
      return;
    }

    const [purchases, payments] = await Promise.all([db.listPurchases(), db.listPayments()]);
    const ledger = computeSupplierLedger(supplier.id, purchases, payments);
    res.json({
      supplier,
      ...ledger,
      purchases: purchases.filter((p) => p.supplierId === supplier.id),
      payments: payments.filter((p) => p.partyType === 'supplier' && p.partyId === supplier.id),
    });
  } catch (err) {
    next(err);
  }
});

export default router;
