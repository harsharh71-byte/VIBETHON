import type {
  BusinessSettings,
  DashboardAnalytics,
  ExpenseRecord,
  InventoryHistoryRecord,
  InvoiceRecord,
  JewelleryCategory,
  JewelleryItem,
  MaterialType,
  MetalRateRecord,
  OperationalAlert,
  PurchaseRecord,
} from '../../shared/types.ts';
import { getIstDateKey, getIstMonthKey, roundMoney } from './accounting.ts';
import { calculateJewelleryPrice, roundCurrency } from './pricing.ts';

const MATERIALS: MaterialType[] = ['Gold', 'Silver', 'Platinum', 'Diamond'];

export function buildDashboardAnalytics(
  items: JewelleryItem[],
  rates: MetalRateRecord[],
  history: InventoryHistoryRecord[],
  settings: BusinessSettings,
  filters?: { material?: MaterialType; category?: JewelleryCategory; startDate?: string; endDate?: string },
  financial?: {
    invoices?: InvoiceRecord[];
    purchases?: PurchaseRecord[];
    expenses?: ExpenseRecord[];
  }
): DashboardAnalytics {
  const startMs = filters?.startDate ? new Date(filters.startDate).getTime() : undefined;
  const endMs = filters?.endDate ? new Date(filters.endDate).getTime() + 86_400_000 : undefined;

  const archivedDesigns = items.filter((i) => i.isArchived).length;
  const scoped = items.filter((item) => {
    if (item.isArchived) return false;
    if (filters?.material && item.material !== filters.material) return false;
    if (filters?.category && item.category !== filters.category) return false;
    if (startMs && new Date(item.createdAt).getTime() < startMs) return false;
    if (endMs && new Date(item.createdAt).getTime() > endMs) return false;
    return true;
  });

  let totalAvailableStock = 0;
  let availableDesigns = 0;
  let outOfStockDesigns = 0;
  let estimatedInventoryValue = 0;

  const matMap = new Map<MaterialType, { designs: number; stockUnits: number; estimatedValue: number }>();
  for (const m of MATERIALS) matMap.set(m, { designs: 0, stockUnits: 0, estimatedValue: 0 });

  const catMap = new Map<JewelleryCategory, { designs: number; stockUnits: number; estimatedValue: number }>();
  const monthlyMap = new Map<string, { designsAdded: number; unitsAdded: number }>();
  const lowStockItems: JewelleryItem[] = [];

  for (const item of scoped) {
    const qty = Math.max(0, item.quantity);
    const available = item.isAvailable && qty > 0;
    if (available) {
      availableDesigns += 1;
      totalAvailableStock += qty;
    } else {
      outOfStockDesigns += 1;
    }
    if (qty <= settings.lowStockThreshold) lowStockItems.push(item);

    let unitPrice = 0;
    try {
      unitPrice = calculateJewelleryPrice(item, rates, settings).estimatedTotal;
    } catch {
      unitPrice = 0;
    }
    const itemValuation = roundCurrency(unitPrice * qty);
    estimatedInventoryValue = roundCurrency(estimatedInventoryValue + itemValuation);

    const matEntry = matMap.get(item.material)!;
    matEntry.designs += 1;
    matEntry.stockUnits += qty;
    matEntry.estimatedValue = roundCurrency(matEntry.estimatedValue + itemValuation);

    const catEntry = catMap.get(item.category) ?? { designs: 0, stockUnits: 0, estimatedValue: 0 };
    catEntry.designs += 1;
    catEntry.stockUnits += qty;
    catEntry.estimatedValue = roundCurrency(catEntry.estimatedValue + itemValuation);
    catMap.set(item.category, catEntry);

    const dt = new Date(item.createdAt);
    const monthKey = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`;
    const mEntry = monthlyMap.get(monthKey) ?? { designsAdded: 0, unitsAdded: 0 };
    mEntry.designsAdded += 1;
    mEntry.unitsAdded += qty;
    monthlyMap.set(monthKey, mEntry);
  }

  // Financial aggregates (IST timezone)
  const invoices = financial?.invoices ?? [];
  const purchases = financial?.purchases ?? [];
  const expenses = financial?.expenses ?? [];
  const todayKey = getIstDateKey();
  const thisMonthKey = getIstMonthKey();

  let todaysSales = 0;
  let todaysCogs = 0;
  let todaysExpenses = 0;
  let monthlyRevenue = 0;
  let customerOutstanding = 0;
  let totalPurchases = 0;
  let supplierOutstanding = 0;
  let totalExpenses = 0;

  const salesByMonth = new Map<string, { sales: number; purchases: number; expenses: number }>();

  const ensureBucket = (key: string) => {
    let b = salesByMonth.get(key);
    if (!b) {
      b = { sales: 0, purchases: 0, expenses: 0 };
      salesByMonth.set(key, b);
    }
    return b;
  };

  for (const inv of invoices) {
    const dk = getIstDateKey(inv.invoiceDate);
    const mk = dk.slice(0, 7);
    if (dk === todayKey) {
      todaysSales = roundMoney(todaysSales + inv.taxableTotal);
      todaysCogs = roundMoney(todaysCogs + inv.totalCogs);
    }
    if (mk === thisMonthKey) {
      monthlyRevenue = roundMoney(monthlyRevenue + inv.taxableTotal);
    }
    customerOutstanding = roundMoney(customerOutstanding + Math.max(0, inv.balanceDue));
    const bucket = ensureBucket(mk);
    bucket.sales = roundMoney(bucket.sales + inv.grandTotal);
  }

  for (const pur of purchases) {
    const mk = getIstDateKey(pur.purchaseDate).slice(0, 7);
    totalPurchases = roundMoney(totalPurchases + pur.totalAmount);
    supplierOutstanding = roundMoney(supplierOutstanding + Math.max(0, pur.balanceDue));
    const bucket = ensureBucket(mk);
    bucket.purchases = roundMoney(bucket.purchases + pur.totalAmount);
  }

  for (const exp of expenses) {
    if (exp.kind !== 'expense') continue;
    const dk = getIstDateKey(exp.date);
    const mk = dk.slice(0, 7);
    totalExpenses = roundMoney(totalExpenses + exp.amount);
    if (dk === todayKey) todaysExpenses = roundMoney(todaysExpenses + exp.amount);
    const bucket = ensureBucket(mk);
    bucket.expenses = roundMoney(bucket.expenses + exp.amount);
  }

  const todaysProfit = roundMoney(todaysSales - todaysCogs - todaysExpenses);

  const salesSeries = Array.from(salesByMonth.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-6)
    .map(([mk, vals]) => {
      const [year, month] = mk.split('-');
      const label = new Date(Date.UTC(Number(year), Number(month) - 1, 1)).toLocaleDateString('en-IN', {
        month: 'short',
        year: '2-digit',
        timeZone: 'UTC',
      });
      return { label, ...vals };
    });

  const latestRateDate =
    rates.length > 0
      ? [...rates].sort((a, b) => new Date(b.effectiveDate).getTime() - new Date(a.effectiveDate).getTime())[0]
          .effectiveDate
      : null;

  // Automated operational alerts & reminders
  const alerts: OperationalAlert[] = [];
  if (lowStockItems.length > 0) {
    const oos = lowStockItems.filter((i) => i.quantity === 0).length;
    alerts.push({
      id: 'alert-low-stock',
      severity: oos > 0 ? 'critical' : 'warning',
      title: `${lowStockItems.length} low-stock design${lowStockItems.length === 1 ? '' : 's'}`,
      detail: oos > 0 ? `${oos} out of stock and ${lowStockItems.length - oos} near threshold.` : 'Review inventory replenishment.',
      link: '/admin/inventory',
    });
  }
  if (customerOutstanding > 0) {
    alerts.push({
      id: 'alert-cust-due',
      severity: 'warning',
      title: 'Pending customer dues',
      detail: `Collect ${settings.currencySymbol}${customerOutstanding.toLocaleString('en-IN')} across open invoices.`,
      link: '/admin/payments',
    });
  }
  if (supplierOutstanding > 0) {
    alerts.push({
      id: 'alert-supp-due',
      severity: 'info',
      title: 'Supplier payables open',
      detail: `${settings.currencySymbol}${supplierOutstanding.toLocaleString('en-IN')} due to bullion/stock suppliers.`,
      link: '/admin/suppliers',
    });
  }
  if (latestRateDate) {
    const ageHours = (Date.now() - new Date(latestRateDate).getTime()) / 3_600_000;
    if (ageHours > 24) {
      alerts.push({
        id: 'alert-stale-rate',
        severity: 'info',
        title: 'Daily gold rate reminder',
        detail: 'Reference metal rates were updated more than 24 hours ago.',
        link: '/admin/rates',
      });
    }
  }

  return {
    summary: {
      totalDesigns: scoped.length,
      activeDesigns: scoped.length,
      totalAvailableStock,
      availableDesigns,
      outOfStockDesigns,
      lowStockCount: lowStockItems.length,
      archivedDesigns,
      estimatedInventoryValue,
      todaysSales,
      monthlyRevenue,
      totalPurchases,
      totalExpenses,
      todaysProfit,
      customerOutstanding,
      supplierOutstanding,
      invoiceCount: invoices.length,
    },
    materialDistribution: MATERIALS.map((material) => ({
      material,
      ...matMap.get(material)!,
    })),
    categoryDistribution: Array.from(catMap.entries())
      .map(([category, data]) => ({ category, ...data }))
      .sort((a, b) => b.stockUnits - a.stockUnits),
    stockAvailability: [
      { status: 'Healthy Stock', count: scoped.filter((i) => i.isAvailable && i.quantity > settings.lowStockThreshold).length },
      { status: 'Low Stock', count: scoped.filter((i) => i.quantity > 0 && i.quantity <= settings.lowStockThreshold).length },
      { status: 'Out of Stock', count: outOfStockDesigns },
    ],
    monthlyAdditions: Array.from(monthlyMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, data]) => {
        const [year, month] = key.split('-');
        const label = new Date(Date.UTC(Number(year), Number(month) - 1, 1)).toLocaleDateString('en-US', {
          month: 'short',
          year: '2-digit',
          timeZone: 'UTC',
        });
        return { month: label, ...data };
      }),
    salesSeries,
    alerts,
    lowStockItems: lowStockItems.sort((a, b) => a.quantity - b.quantity).slice(0, 8),
    recentDesigns: [...scoped]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 6),
    recentHistory: history.slice(0, 12),
    ratesLastUpdated: latestRateDate,
  };
}
