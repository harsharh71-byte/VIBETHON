import { z } from 'zod';

export const MaterialSchema = z.enum(['Gold', 'Silver', 'Platinum', 'Diamond']);

export const CategorySchema = z.enum([
  'Rings',
  'Chains',
  'Necklaces',
  'Earrings',
  'Bangles',
  'Bracelets',
  'Pendants',
  'Mangalsutra',
  'Anklets',
  'Other',
]);

export const MakingChargeTypeSchema = z.enum(['per_gram', 'fixed', 'percentage']);
export const PaymentMethodSchema = z.enum(['Cash', 'UPI', 'Card', 'Bank', 'Advance']);
export const GstSupplyTypeSchema = z.enum(['intra_state', 'inter_state']);
export const UserRoleSchema = z.enum(['admin', 'manager', 'accountant', 'staff', 'customer']);
export const AccountTypeSchema = z.enum(['Asset', 'Liability', 'Equity', 'Revenue', 'Expense']);

export const RegisterSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(160),
  password: z.string().min(6).max(128),
  phone: z.string().trim().min(6).max(30).optional().or(z.literal('')),
});

export const LoginSchema = z.object({
  email: z.string().trim().email().max(160),
  password: z.string().min(1).max(128),
});

export const SetupAdminSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(160),
  password: z.string().min(8, 'Admin password must be at least 8 characters').max(128),
});

export const CreateUserSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(160),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  role: UserRoleSchema,
  phone: z.string().trim().max(30).optional().or(z.literal('')),
});

export const UpdateUserRoleSchema = z.object({
  role: UserRoleSchema.optional(),
  status: z.enum(['active', 'inactive']).optional(),
});

export const DiamondDetailsSchema = z.object({
  carat: z.number().min(0.01).max(100),
  cut: z.string().trim().min(1).max(60),
  clarity: z.string().trim().min(1).max(40),
  colour: z.string().trim().min(1).max(40),
  setting: z.string().trim().min(1).max(80),
  certification: z.string().trim().max(80).optional(),
});

export const CreateJewellerySchema = z.object({
  designId: z
    .string()
    .trim()
    .min(3)
    .max(32)
    .regex(/^[A-Za-z0-9-]+$/, 'Design ID may only contain letters, numbers, and hyphens'),
  name: z.string().trim().min(2).max(140),
  material: MaterialSchema,
  category: CategorySchema,
  description: z.string().trim().min(5).max(1200),
  imageUrl: z.string().trim().max(500).optional().default(''),
  hsnCode: z.string().trim().max(16).optional(),
  grossWeightGrams: z.number().min(0).max(5000),
  netMetalWeightGrams: z.number().min(0).max(5000),
  stoneWeightGrams: z.number().min(0).max(1000).optional().default(0),
  purity: z.string().trim().min(1).max(40),
  metalBaseForDiamond: z.enum(['Gold', 'Platinum', 'Silver']).optional(),
  metalPurityForDiamond: z.string().trim().max(40).optional(),
  diamondDetails: DiamondDetailsSchema.optional(),
  makingChargeType: MakingChargeTypeSchema,
  makingChargeValue: z.number().min(0).max(10_000_000),
  wastagePercentage: z.number().min(0).max(100),
  stoneValue: z.number().min(0).max(100_000_000).optional().default(0),
  costPrice: z.number().min(0).max(100_000_000).optional(),
  quantity: z.number().int().min(0).max(10000),
  isAvailable: z.boolean().optional(),
  featured: z.boolean().optional().default(false),
  tags: z.array(z.string().trim().max(40)).max(15).optional().default([]),
});

export const UpdateJewellerySchema = CreateJewellerySchema.partial().omit({ designId: true });

export const AdjustStockSchema = z.object({
  quantity: z.number().int().min(0).max(10000),
  note: z.string().trim().max(240).optional(),
});

export const UpdateRateSchema = z.object({
  material: MaterialSchema,
  purity: z.string().trim().min(1).max(40),
  ratePerUnit: z.number().positive().max(100_000_000),
  unit: z.enum(['gram', 'carat']).optional(),
  notes: z.string().trim().max(240).optional(),
});

export const UpdateSettingsSchema = z.object({
  storeName: z.string().trim().min(2).max(100).optional(),
  legalName: z.string().trim().min(2).max(140).optional(),
  tagline: z.string().trim().max(200).optional(),
  gstin: z.string().trim().max(20).optional(),
  stateName: z.string().trim().max(60).optional(),
  stateCode: z.string().trim().max(4).optional(),
  timezone: z.string().trim().max(60).optional(),
  currencySymbol: z.string().trim().min(1).max(6).optional(),
  currencyCode: z.string().trim().min(3).max(6).optional(),
  taxPercentage: z.number().min(0).max(50).optional(),
  makingChargeGstPercentage: z.number().min(0).max(50).optional(),
  invoicePrefix: z.string().trim().min(1).max(20).optional(),
  invoiceTerms: z.string().trim().max(600).optional(),
  bankName: z.string().trim().max(120).optional(),
  bankAccountNumber: z.string().trim().max(40).optional(),
  bankIfsc: z.string().trim().max(20).optional(),
  upiId: z.string().trim().max(80).optional(),
  weightToleranceGrams: z.number().min(0.5).max(50).optional(),
  diamondCaratTolerance: z.number().min(0.1).max(5).optional(),
  lowStockThreshold: z.number().int().min(1).max(100).optional(),
  defaultWastagePercentage: z.number().min(0).max(50).optional(),
  priceDisclaimer: z.string().trim().max(600).optional(),
  customerInstruction: z.string().trim().max(400).optional(),
  contactPhone: z.string().trim().max(40).optional(),
  contactEmail: z.string().trim().email().max(140).optional(),
  showroomAddress: z.string().trim().max(300).optional(),
});

export const CustomerUpsertSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(160).optional().or(z.literal('')),
  phone: z.string().trim().min(5).max(30),
  address: z.string().trim().max(260).optional().default(''),
  gstin: z.string().trim().max(20).optional().default(''),
  stateName: z.string().trim().max(60).optional().default('Maharashtra'),
  stateCode: z.string().trim().max(4).optional().default('27'),
  preferredMaterial: MaterialSchema.optional(),
});

export const SupplierUpsertSchema = z.object({
  name: z.string().trim().min(2).max(140),
  contactPerson: z.string().trim().min(1).max(100),
  phone: z.string().trim().min(5).max(30),
  email: z.string().trim().email().max(160).optional().or(z.literal('')),
  address: z.string().trim().max(260).optional().default(''),
  gstin: z.string().trim().max(20).optional().default(''),
  stateName: z.string().trim().min(2).max(60).default('Maharashtra'),
  stateCode: z.string().trim().min(1).max(4).default('27'),
  notes: z.string().trim().max(400).optional().default(''),
});

export const CreateInvoiceLineSchema = z.object({
  jewelleryId: z.string().trim().optional(),
  designId: z.string().trim().min(1).max(40),
  name: z.string().trim().min(1).max(160),
  hsnCode: z.string().trim().max(16).optional().default('7113'),
  material: MaterialSchema,
  purity: z.string().trim().min(1).max(40),
  quantity: z.number().int().min(1).max(500),
  grossWeightGrams: z.number().min(0.01).max(5000),
  stoneWeightGrams: z.number().min(0).max(5000).default(0),
  ratePerGram: z.number().positive().max(100_000_000),
  wastagePercentage: z.number().min(0).max(100).default(0),
  makingChargeType: MakingChargeTypeSchema.default('per_gram'),
  makingChargeInput: z.number().min(0).max(10_000_000).default(0),
  stoneValue: z.number().min(0).max(100_000_000).default(0),
  discountAmount: z.number().min(0).max(100_000_000).default(0),
  gstRate: z.number().min(0).max(50).optional(),
});

export const CreateInvoiceSchema = z.object({
  customerId: z.string().trim().min(1),
  invoiceDate: z.string().trim().optional(),
  dueDate: z.string().trim().optional(),
  supplyType: GstSupplyTypeSchema.optional(),
  items: z.array(CreateInvoiceLineSchema).min(1).max(50),
  extraDiscount: z.number().min(0).max(100_000_000).optional().default(0),
  initialPaymentAmount: z.number().min(0).max(100_000_000).optional().default(0),
  initialPaymentMethod: PaymentMethodSchema.optional().default('UPI'),
  initialPaymentRef: z.string().trim().max(100).optional().default(''),
  notes: z.string().trim().max(500).optional().default(''),
});

export const CreatePurchaseSchema = z.object({
  supplierId: z.string().trim().min(1),
  purchaseDate: z.string().trim().optional(),
  supplierInvoiceRef: z.string().trim().max(80).optional().default(''),
  supplyType: GstSupplyTypeSchema.default('intra_state'),
  description: z.string().trim().min(2).max(240),
  material: MaterialSchema,
  purity: z.string().trim().min(1).max(40),
  weightGrams: z.number().positive().max(100000),
  ratePerGram: z.number().positive().max(100_000_000),
  gstRate: z.number().min(0).max(50).optional(),
  linkedJewelleryId: z.string().trim().optional().or(z.literal('')),
  linkedQuantityAdded: z.number().int().min(0).max(5000).optional().default(0),
  paidAmount: z.number().min(0).max(100_000_000).optional().default(0),
  paymentMethod: PaymentMethodSchema.optional().default('Bank'),
  paymentRef: z.string().trim().max(100).optional().default(''),
  dueDate: z.string().trim().optional(),
});

export const CreatePaymentSchema = z.object({
  direction: z.enum(['receipt', 'payout']),
  partyType: z.enum(['customer', 'supplier', 'other']),
  partyId: z.string().trim().optional().or(z.literal('')),
  partyName: z.string().trim().min(1).max(140),
  referenceType: z.enum(['invoice', 'purchase', 'advance', 'general']).default('general'),
  referenceId: z.string().trim().optional().or(z.literal('')),
  method: PaymentMethodSchema,
  amount: z.number().positive().max(500_000_000),
  paymentDate: z.string().trim().optional(),
  transactionRef: z.string().trim().max(100).optional().default(''),
  notes: z.string().trim().max(300).optional().default(''),
});

export const CreateExpenseSchema = z.object({
  kind: z.enum(['expense', 'income']).default('expense'),
  date: z.string().trim().optional(),
  category: z.string().trim().min(2).max(80),
  description: z.string().trim().min(2).max(260),
  vendorOrSource: z.string().trim().min(1).max(140),
  paymentMethod: PaymentMethodSchema.default('Cash'),
  amount: z.number().positive().max(500_000_000),
  gstAmount: z.number().min(0).max(50_000_000).default(0),
  supplyType: GstSupplyTypeSchema.optional().default('intra_state'),
  referenceNo: z.string().trim().max(80).optional().default(''),
});

export const CreateAccountSchema = z.object({
  code: z.string().trim().regex(/^[0-9]{4}$/, 'Account code must be a 4-digit number'),
  name: z.string().trim().min(2).max(100),
  type: AccountTypeSchema,
  subType: z.string().trim().min(2).max(60),
  description: z.string().trim().max(240).optional().default(''),
});

export const CreateJournalSchema = z.object({
  date: z.string().trim().optional(),
  narration: z.string().trim().min(3).max(300),
  referenceNumber: z.string().trim().max(80).optional().default(''),
  lines: z
    .array(
      z.object({
        accountCode: z.string().trim().min(4).max(10),
        debit: z.number().min(0).default(0),
        credit: z.number().min(0).default(0),
        memo: z.string().trim().max(200).optional(),
      })
    )
    .min(2)
    .max(30),
});

export const ValidateDesignSchema = z.object({
  designId: z.string().trim().min(1).max(40),
  material: MaterialSchema.optional(),
  category: CategorySchema.optional(),
  preferredWeight: z.number().min(0).max(5000).optional(),
  preferredCarat: z.number().min(0).max(100).optional(),
  saveQuote: z.boolean().optional().default(false),
});

export const AiDiscoverSchema = z.object({
  query: z.string().trim().min(3).max(400),
});

export const AiInsightsSchema = z.object({
  question: z.string().trim().min(3).max(500),
});

export function isSafeImageUrl(url: string): boolean {
  if (!url) return true;
  if (url.startsWith('/')) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}
