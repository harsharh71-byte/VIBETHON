export type MaterialType = 'Gold' | 'Silver' | 'Platinum' | 'Diamond';

export type JewelleryCategory =
  | 'Rings'
  | 'Chains'
  | 'Necklaces'
  | 'Earrings'
  | 'Bangles'
  | 'Bracelets'
  | 'Pendants'
  | 'Mangalsutra'
  | 'Anklets'
  | 'Other';

export type MakingChargeType = 'per_gram' | 'fixed' | 'percentage';

export type UserRole = 'admin' | 'manager' | 'accountant' | 'staff' | 'customer';

export type PaymentMethod = 'Cash' | 'UPI' | 'Card' | 'Bank' | 'Advance';

export type GstSupplyType = 'intra_state' | 'inter_state';

export type AccountType = 'Asset' | 'Liability' | 'Equity' | 'Revenue' | 'Expense';

export type PermissionKey =
  | 'dashboard.view'
  | 'billing.create'
  | 'billing.view'
  | 'inventory.manage'
  | 'inventory.view'
  | 'customers.manage'
  | 'customers.view'
  | 'suppliers.manage'
  | 'purchases.manage'
  | 'payments.manage'
  | 'expenses.manage'
  | 'gst.view'
  | 'accounting.view'
  | 'accounting.manage'
  | 'rates.manage'
  | 'settings.manage'
  | 'users.manage'
  | 'reports.view'
  | 'ai.insights';

export interface RoleDefinition {
  role: UserRole;
  label: string;
  description: string;
  permissions: PermissionKey[];
}

export interface DiamondDetails {
  carat: number;
  cut: string;
  clarity: string;
  colour: string;
  setting: string;
  certification?: string;
}

export interface JewelleryItem {
  id: string;
  designId: string;
  name: string;
  material: MaterialType;
  category: JewelleryCategory;
  description: string;
  imageUrl: string;
  hsnCode?: string;
  grossWeightGrams: number;
  netMetalWeightGrams: number;
  stoneWeightGrams: number;
  purity: string;
  metalBaseForDiamond?: 'Gold' | 'Platinum' | 'Silver';
  metalPurityForDiamond?: string;
  diamondDetails?: DiamondDetails;
  makingChargeType: MakingChargeType;
  makingChargeValue: number;
  wastagePercentage: number;
  stoneValue: number;
  costPrice?: number;
  quantity: number;
  isAvailable: boolean;
  isArchived: boolean;
  featured: boolean;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface MaterialConfig {
  id: string;
  name: MaterialType;
  description: string;
  purities: string[];
  allowedCategories: JewelleryCategory[];
  measurementUnit: 'grams' | 'carats';
}

export interface CategoryConfig {
  id: string;
  name: JewelleryCategory;
  description: string;
  materials: MaterialType[];
}

export interface MetalRateRecord {
  id: string;
  material: 'Gold' | 'Silver' | 'Platinum' | 'Diamond';
  purity: string;
  ratePerUnit: number;
  unit: 'gram' | 'carat';
  source: 'manual' | 'api';
  effectiveDate: string;
  updatedBy: string;
  notes?: string;
  createdAt: string;
}

export interface BusinessSettings {
  id: string;
  storeName: string;
  legalName: string;
  tagline: string;
  gstin: string;
  stateName: string;
  stateCode: string;
  timezone: string;
  currencySymbol: string;
  currencyCode: string;
  taxPercentage: number;
  makingChargeGstPercentage: number;
  invoicePrefix: string;
  invoiceTerms: string;
  bankName: string;
  bankAccountNumber: string;
  bankIfsc: string;
  upiId: string;
  weightToleranceGrams: number;
  diamondCaratTolerance: number;
  lowStockThreshold: number;
  defaultWastagePercentage: number;
  priceDisclaimer: string;
  customerInstruction: string;
  contactPhone: string;
  contactEmail: string;
  showroomAddress: string;
  updatedAt: string;
}

export interface PriceBreakdown {
  designId: string;
  jewelleryName: string;
  material: MaterialType;
  purity: string;
  rateUsedPerUnit: number;
  rateUnit: 'gram' | 'carat';
  rateEffectiveDate: string;
  netMetalWeightGrams: number;
  diamondCarat?: number;
  metalValue: number;
  wastagePercentage: number;
  wastageCharge: number;
  makingChargeType: MakingChargeType;
  makingChargeInput: number;
  makingCharges: number;
  stoneValue: number;
  taxableAmount: number;
  taxPercentage: number;
  taxAmount: number;
  estimatedTotal: number;
  disclaimer: string;
  calculatedAt: string;
}

export interface PriceQuoteRecord extends PriceBreakdown {
  id: string;
  jewelleryId: string;
  customerId?: string;
  rateSnapshotId?: string;
  createdAt: string;
}

export interface InventoryHistoryRecord {
  id: string;
  jewelleryId: string;
  designId: string;
  jewelleryName: string;
  action: 'created' | 'updated' | 'stock_adjusted' | 'billed' | 'purchased' | 'archived' | 'restored' | 'deleted';
  previousQuantity?: number;
  newQuantity?: number;
  note: string;
  performedBy: string;
  timestamp: string;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: 'active' | 'inactive';
  phone?: string;
  permissions?: PermissionKey[];
  createdAt: string;
}

export interface CustomerRecord {
  id: string;
  customerId: string;
  userId?: string;
  name: string;
  email: string;
  phone: string;
  address?: string;
  gstin?: string;
  stateName?: string;
  stateCode?: string;
  savedDesignIds: string[];
  preferredMaterial?: MaterialType;
  registeredAt: string;
}

export interface SupplierRecord {
  id: string;
  supplierId: string;
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  address: string;
  gstin?: string;
  stateName: string;
  stateCode: string;
  notes?: string;
  createdAt: string;
}

export interface InvoiceLineItem {
  jewelleryId?: string;
  designId: string;
  name: string;
  hsnCode: string;
  material: MaterialType;
  purity: string;
  quantity: number;
  grossWeightGrams: number;
  stoneWeightGrams: number;
  netMetalWeightGrams: number;
  ratePerGram: number;
  metalValue: number;
  wastagePercentage: number;
  wastageCharge: number;
  makingChargeType: MakingChargeType;
  makingChargeInput: number;
  makingCharges: number;
  stoneValue: number;
  discountAmount: number;
  taxableAmount: number;
  gstRate: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  lineTotal: number;
  costEstimate: number;
}

export interface InvoiceRecord {
  id: string;
  invoiceNumber: string;
  invoiceDate: string;
  dueDate?: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerAddress?: string;
  customerGstin?: string;
  customerState: string;
  customerStateCode: string;
  supplyType: GstSupplyType;
  items: InvoiceLineItem[];
  subtotal: number;
  discountTotal: number;
  taxableTotal: number;
  cgstTotal: number;
  sgstTotal: number;
  igstTotal: number;
  gstTotal: number;
  roundOff: number;
  grandTotal: number;
  paidAmount: number;
  balanceDue: number;
  paymentStatus: 'paid' | 'partial' | 'unpaid';
  totalCogs: number;
  journalEntryId?: string;
  notes?: string;
  createdBy: string;
  createdAt: string;
}

export interface PurchaseRecord {
  id: string;
  purchaseNumber: string;
  purchaseDate: string;
  supplierInvoiceRef?: string;
  supplierId: string;
  supplierName: string;
  supplierGstin?: string;
  supplyType: GstSupplyType;
  description: string;
  material: MaterialType;
  purity: string;
  weightGrams: number;
  ratePerGram: number;
  linkedJewelleryId?: string;
  linkedQuantityAdded?: number;
  taxableAmount: number;
  gstRate: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalAmount: number;
  paidAmount: number;
  balanceDue: number;
  paymentStatus: 'paid' | 'partial' | 'unpaid';
  dueDate?: string;
  journalEntryId?: string;
  createdBy: string;
  createdAt: string;
}

export interface PaymentRecord {
  id: string;
  receiptNumber: string;
  paymentDate: string;
  direction: 'receipt' | 'payout';
  partyType: 'customer' | 'supplier' | 'other';
  partyId?: string;
  partyName: string;
  referenceType?: 'invoice' | 'purchase' | 'advance' | 'general';
  referenceId?: string;
  referenceNumber?: string;
  method: PaymentMethod;
  amount: number;
  transactionRef?: string;
  notes?: string;
  journalEntryId?: string;
  recordedBy: string;
  createdAt: string;
}

export interface ExpenseRecord {
  id: string;
  voucherNumber: string;
  date: string;
  kind: 'expense' | 'income';
  category: string;
  description: string;
  vendorOrSource: string;
  paymentMethod: PaymentMethod;
  amount: number;
  gstAmount: number;
  supplyType?: GstSupplyType;
  totalAmount: number;
  referenceNo?: string;
  journalEntryId?: string;
  recordedBy: string;
  createdAt: string;
}

export interface AccountRecord {
  id: string;
  code: string;
  name: string;
  type: AccountType;
  subType: string;
  description?: string;
  isSystem: boolean;
}

export interface JournalEntryLine {
  accountId: string;
  accountCode: string;
  accountName: string;
  accountType: AccountType;
  debit: number;
  credit: number;
  memo?: string;
}

export interface JournalEntryRecord {
  id: string;
  entryNumber: string;
  date: string;
  narration: string;
  referenceType: 'invoice' | 'purchase' | 'payment' | 'expense' | 'income' | 'manual';
  referenceId?: string;
  referenceNumber?: string;
  lines: JournalEntryLine[];
  totalDebit: number;
  totalCredit: number;
  createdBy: string;
  createdAt: string;
}

export interface GstRecord {
  id: string;
  date: string;
  direction: 'output' | 'input';
  sourceType: 'invoice' | 'purchase' | 'expense';
  sourceId: string;
  documentNumber: string;
  partyName: string;
  partyGstin?: string;
  hsnCode: string;
  supplyType: GstSupplyType;
  taxableAmount: number;
  gstRate: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalTax: number;
}

export interface AuditLogRecord {
  id: string;
  timestamp: string;
  actorName: string;
  actorEmail: string;
  actorRole: UserRole;
  action: string;
  entityType: string;
  entityId?: string;
  summary: string;
}

export interface DiscoverySearchParams {
  material?: MaterialType;
  category?: JewelleryCategory;
  preferredWeight?: number;
  preferredCarat?: number;
  purity?: string;
  search?: string;
  includeUnavailable?: boolean;
}

export interface DiscoveryMatch extends JewelleryItem {
  weightDelta?: number;
  caratDelta?: number;
  closenessScore?: number;
}

export interface OperationalAlert {
  id: string;
  severity: 'critical' | 'warning' | 'info';
  title: string;
  detail: string;
  link: string;
}

export interface DashboardAnalytics {
  summary: {
    totalDesigns: number;
    activeDesigns: number;
    totalAvailableStock: number;
    availableDesigns: number;
    outOfStockDesigns: number;
    lowStockCount: number;
    archivedDesigns: number;
    estimatedInventoryValue: number;
    // Financial KPIs
    todaysSales: number;
    monthlyRevenue: number;
    totalPurchases: number;
    totalExpenses: number;
    todaysProfit: number;
    customerOutstanding: number;
    supplierOutstanding: number;
    invoiceCount: number;
  };
  materialDistribution: Array<{
    material: MaterialType;
    designs: number;
    stockUnits: number;
    estimatedValue: number;
  }>;
  categoryDistribution: Array<{
    category: JewelleryCategory;
    designs: number;
    stockUnits: number;
    estimatedValue: number;
  }>;
  stockAvailability: Array<{
    status: string;
    count: number;
  }>;
  monthlyAdditions: Array<{
    month: string;
    designsAdded: number;
    unitsAdded: number;
  }>;
  salesSeries: Array<{
    label: string;
    sales: number;
    purchases: number;
    expenses: number;
  }>;
  alerts: OperationalAlert[];
  lowStockItems: JewelleryItem[];
  recentDesigns: JewelleryItem[];
  recentHistory: InventoryHistoryRecord[];
  ratesLastUpdated: string | null;
}

export interface AiParsedFilters {
  material?: MaterialType;
  category?: JewelleryCategory;
  preferredWeight?: number;
  maxWeight?: number;
  minWeight?: number;
  preferredCarat?: number;
  maxCarat?: number;
  minCarat?: number;
  purity?: string;
  keywords?: string[];
  summary: string;
}
