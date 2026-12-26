import { Router } from 'express';
import { db } from '../db/database.ts';
import { recordAudit, requireAuth, requirePermission, type AuthenticatedRequest } from '../middleware/auth.ts';
import { computeCustomerLedger } from '../utils/accounting.ts';
import { CustomerUpsertSchema } from '../utils/validation.ts';

const router = Router();

router.get('/', requireAuth, requirePermission('customers.view'), async (_req, res, next) => {
  try {
    const [customers, invoices, payments] = await Promise.all([
      db.listCustomers(),
      db.listInvoices(),
      db.listPayments(),
    ]);

    const enriched = customers.map((customer) => {
      const ledger = computeCustomerLedger(customer.id, invoices, payments);
      const custInvoices = invoices.filter((i) => i.customerId === customer.id);
      return {
        ...customer,
        totalBilled: ledger.totalBilled,
        totalPaid: ledger.totalPaid,
        outstandingBalance: ledger.closingBalance,
        invoiceCount: custInvoices.length,
      };
    });

    res.json({ customers: enriched });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAuth, requirePermission('customers.manage'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = CustomerUpsertSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid customer details.' });
      return;
    }

    const created = await db.createCustomer({
      name: parsed.data.name,
      email: parsed.data.email || '',
      phone: parsed.data.phone,
      address: parsed.data.address,
      gstin: parsed.data.gstin,
      stateName: parsed.data.stateName,
      stateCode: parsed.data.stateCode,
      preferredMaterial: parsed.data.preferredMaterial,
      savedDesignIds: [],
    });

    await recordAudit(
      req,
      'customer.created',
      'Customer',
      `Added customer ${created.name} (${created.customerId})`,
      created.id
    );
    res.status(201).json({ customer: created });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', requireAuth, requirePermission('customers.manage'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = CustomerUpsertSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid customer update.' });
      return;
    }

    const updated = await db.updateCustomer(String(req.params.id), parsed.data);
    if (!updated) {
      res.status(404).json({ error: 'Customer not found.' });
      return;
    }

    await recordAudit(
      req,
      'customer.updated',
      'Customer',
      `Updated customer ${updated.name} (${updated.customerId})`,
      updated.id
    );
    res.json({ customer: updated });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/ledger', requireAuth, requirePermission('customers.view'), async (req, res, next) => {
  try {
    const customerId = String(req.params.id);
    const customer = await db.findCustomerById(customerId);
    if (!customer) {
      res.status(404).json({ error: 'Customer not found.' });
      return;
    }

    const [invoices, payments] = await Promise.all([db.listInvoices(), db.listPayments()]);
    const ledger = computeCustomerLedger(customer.id, invoices, payments);
    res.json({
      customer,
      ...ledger,
      invoices: invoices.filter((i) => i.customerId === customer.id),
      payments: payments.filter((p) => p.partyType === 'customer' && p.partyId === customer.id),
    });
  } catch (err) {
    next(err);
  }
});

export default router;
