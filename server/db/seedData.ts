import type {
  AccountRecord,
  AuditLogRecord,
  BusinessSettings,
  CategoryConfig,
  CustomerRecord,
  ExpenseRecord,
  GstRecord,
  InventoryHistoryRecord,
  InvoiceRecord,
  JewelleryItem,
  JournalEntryRecord,
  MaterialConfig,
  MetalRateRecord,
  PaymentRecord,
  PurchaseRecord,
  SupplierRecord,
} from '../../shared/types.ts';
import { buildBalancedJournalLines } from '../utils/accounting.ts';
import { calculateInvoiceLine, calculateInvoiceTotals } from '../utils/billing.ts';

export const IMG_GOLD_NECKLACE = '/src/assets/images/gold_necklace_editorial_1798262881052.jpg';
export const IMG_DIAMOND_RING = '/src/assets/images/diamond_ring_solitaire_1798262880867.jpg';
export const IMG_GOLD_BANGLES = '/src/assets/images/gold_bangles_set_1798262882171.jpg';
export const IMG_SILVER_BRACELET = '/src/assets/images/silver_bracelet_artisan_1798262881865.jpg';
export const IMG_PLATINUM_PENDANT = '/src/assets/images/platinum_pendant_modern_1798262882976.jpg';
export const IMG_HERO_ATELIER = '/src/assets/images/hero_aurelia_atelier_1798262879148.jpg';

export const SEED_SETTINGS: BusinessSettings = {
  id: 'settings-default',
  storeName: 'AURELIA AI',
  legalName: 'Aurelia Fine Jewellers Pvt. Ltd.',
  tagline: 'Intelligent Jewellery Management. Smarter Design Discovery.',
  gstin: '27AABCA1234F1Z5',
  stateName: 'Maharashtra',
  stateCode: '27',
  timezone: 'Asia/Kolkata',
  currencySymbol: '₹',
  currencyCode: 'INR',
  taxPercentage: 3,
  makingChargeGstPercentage: 5,
  invoicePrefix: 'AUR-INV-',
  invoiceTerms:
    'Goods once sold are subject to hallmarked buyback & exchange policies. Subject to Mumbai jurisdiction. E. & O.E.',
  bankName: 'HDFC Bank Ltd.',
  bankAccountNumber: '50200048902100',
  bankIfsc: 'HDFC0000240',
  upiId: 'aureliajewellers@hdfcbank',
  weightToleranceGrams: 4,
  diamondCaratTolerance: 0.5,
  lowStockThreshold: 3,
  defaultWastagePercentage: 8,
  priceDisclaimer:
    'Prices are indicative estimates and may change according to current market rates, final weight, purity, stones and store policies. Final pricing must be confirmed by the jewellery store.',
  customerInstruction:
    'Note your Design ID and contact our jewellery store representative directly to proceed with your selection.',
  contactPhone: '+91 22 4890 2100',
  contactEmail: 'concierge@aurelia-atelier.example',
  showroomAddress: '42 Heritage Arcade, Zaveri Precinct, Mumbai - 400002',
  updatedAt: '2026-12-25T10:00:00.000Z',
};

export const SEED_ACCOUNTS: AccountRecord[] = [
  // Assets (1xxx)
  { id: 'acc-1001', code: '1001', name: 'Cash in Hand', type: 'Asset', subType: 'Current Asset', isSystem: true },
  { id: 'acc-1002', code: '1002', name: 'Bank Account', type: 'Asset', subType: 'Current Asset', isSystem: true },
  { id: 'acc-1100', code: '1100', name: 'Accounts Receivable', type: 'Asset', subType: 'Current Asset', isSystem: true },
  { id: 'acc-1200', code: '1200', name: 'Jewellery Inventory', type: 'Asset', subType: 'Inventory', isSystem: true },
  { id: 'acc-1301', code: '1301', name: 'Input CGST Credit', type: 'Asset', subType: 'Tax Asset', isSystem: true },
  { id: 'acc-1302', code: '1302', name: 'Input SGST Credit', type: 'Asset', subType: 'Tax Asset', isSystem: true },
  { id: 'acc-1303', code: '1303', name: 'Input IGST Credit', type: 'Asset', subType: 'Tax Asset', isSystem: true },
  // Liabilities (2xxx)
  { id: 'acc-2001', code: '2001', name: 'Accounts Payable', type: 'Liability', subType: 'Current Liability', isSystem: true },
  { id: 'acc-2100', code: '2100', name: 'Customer Advances', type: 'Liability', subType: 'Current Liability', isSystem: true },
  { id: 'acc-2201', code: '2201', name: 'Output CGST Payable', type: 'Liability', subType: 'Tax Liability', isSystem: true },
  { id: 'acc-2202', code: '2202', name: 'Output SGST Payable', type: 'Liability', subType: 'Tax Liability', isSystem: true },
  { id: 'acc-2203', code: '2203', name: 'Output IGST Payable', type: 'Liability', subType: 'Tax Liability', isSystem: true },
  // Equity (3xxx)
  { id: 'acc-3001', code: '3001', name: "Owner's Capital", type: 'Equity', subType: 'Capital', isSystem: true },
  { id: 'acc-3002', code: '3002', name: 'Retained Earnings', type: 'Equity', subType: 'Reserves', isSystem: true },
  // Revenue (4xxx)
  { id: 'acc-4001', code: '4001', name: 'Jewellery Sales Revenue', type: 'Revenue', subType: 'Operating Revenue', isSystem: true },
  { id: 'acc-4002', code: '4002', name: 'Making & Repair Income', type: 'Revenue', subType: 'Service Revenue', isSystem: true },
  { id: 'acc-4009', code: '4009', name: 'Other Business Income', type: 'Revenue', subType: 'Other Income', isSystem: true },
  // Expenses (5xxx)
  { id: 'acc-5001', code: '5001', name: 'Cost of Goods Sold', type: 'Expense', subType: 'Direct Cost', isSystem: true },
  { id: 'acc-5101', code: '5101', name: 'Showroom Rent', type: 'Expense', subType: 'Operating Expense', isSystem: true },
  { id: 'acc-5102', code: '5102', name: 'Salaries & Wages', type: 'Expense', subType: 'Operating Expense', isSystem: true },
  { id: 'acc-5103', code: '5103', name: 'Electricity & Utilities', type: 'Expense', subType: 'Operating Expense', isSystem: true },
  { id: 'acc-5104', code: '5104', name: 'Hallmark & Assay Fees', type: 'Expense', subType: 'Operating Expense', isSystem: true },
  { id: 'acc-5105', code: '5105', name: 'Packaging & Security', type: 'Expense', subType: 'Operating Expense', isSystem: true },
  { id: 'acc-5106', code: '5106', name: 'Marketing & Promotion', type: 'Expense', subType: 'Operating Expense', isSystem: true },
  { id: 'acc-5107', code: '5107', name: 'Bank & UPI Charges', type: 'Expense', subType: 'Operating Expense', isSystem: true },
  { id: 'acc-5109', code: '5109', name: 'Miscellaneous Expenses', type: 'Expense', subType: 'Operating Expense', isSystem: true },
];

export const SEED_MATERIALS: MaterialConfig[] = [
  {
    id: 'mat-gold',
    name: 'Gold',
    description: 'Hallmarked 18K, 22K, and 24K heritage and contemporary gold creations.',
    purities: ['18K', '22K', '24K'],
    allowedCategories: [
      'Rings', 'Chains', 'Necklaces', 'Earrings', 'Bangles', 'Bracelets', 'Pendants', 'Mangalsutra', 'Anklets', 'Other',
    ],
    measurementUnit: 'grams',
  },
  {
    id: 'mat-silver',
    name: 'Silver',
    description: 'Refined 925 sterling and 999 fine silver crafted for daily and ceremonial wear.',
    purities: ['925', '999'],
    allowedCategories: ['Rings', 'Chains', 'Necklaces', 'Earrings', 'Bangles', 'Bracelets', 'Pendants', 'Anklets', 'Other'],
    measurementUnit: 'grams',
  },
  {
    id: 'mat-platinum',
    name: 'Platinum',
    description: 'Rare Pt950 architectural pieces with enduring natural lustre.',
    purities: ['950', '900'],
    allowedCategories: ['Rings', 'Chains', 'Necklaces', 'Earrings', 'Bracelets', 'Pendants', 'Other'],
    measurementUnit: 'grams',
  },
  {
    id: 'mat-diamond',
    name: 'Diamond',
    description: 'Certified natural diamonds set in precision-engineered platinum and gold mounts.',
    purities: ['VVS1', 'VVS2', 'VS1', 'VS2', 'IF'],
    allowedCategories: ['Rings', 'Necklaces', 'Earrings', 'Bangles', 'Bracelets', 'Pendants', 'Mangalsutra'],
    measurementUnit: 'carats',
  },
];

export const SEED_CATEGORIES: CategoryConfig[] = [
  { id: 'cat-rings', name: 'Rings', description: 'Solitaires, bands, and sculptural daily rings.', materials: ['Gold', 'Silver', 'Platinum', 'Diamond'] },
  { id: 'cat-chains', name: 'Chains', description: 'Box, cable, and heritage woven link chains.', materials: ['Gold', 'Silver', 'Platinum'] },
  { id: 'cat-necklaces', name: 'Necklaces', description: 'Bridal layers, chokers, and fine collar necklaces.', materials: ['Gold', 'Silver', 'Platinum', 'Diamond'] },
  { id: 'cat-earrings', name: 'Earrings', description: 'Studs, drops, hoops, and heirloom jhumkas.', materials: ['Gold', 'Silver', 'Platinum', 'Diamond'] },
  { id: 'cat-bangles', name: 'Bangles', description: 'Carved kadas, filigree sets, and hinged ovals.', materials: ['Gold', 'Silver', 'Diamond'] },
  { id: 'cat-bracelets', name: 'Bracelets', description: 'Woven cuffs, tennis lines, and delicate links.', materials: ['Gold', 'Silver', 'Platinum', 'Diamond'] },
  { id: 'cat-pendants', name: 'Pendants', description: 'Single-stone drops, medallions, and minimal charms.', materials: ['Gold', 'Silver', 'Platinum', 'Diamond'] },
  { id: 'cat-mangalsutra', name: 'Mangalsutra', description: 'Contemporary and classic gold-bead bridal pendants.', materials: ['Gold', 'Diamond'] },
  { id: 'cat-anklets', name: 'Anklets', description: 'Artisanal chain anklets and ceremonial payals.', materials: ['Gold', 'Silver'] },
  { id: 'cat-other', name: 'Other', description: 'Bespoke ceremonial sets and collector accents.', materials: ['Gold', 'Silver', 'Platinum'] },
];

export const SEED_RATES: MetalRateRecord[] = [
  {
    id: 'rate-g22-hist1',
    material: 'Gold',
    purity: '22K',
    ratePerUnit: 6940,
    unit: 'gram',
    source: 'manual',
    effectiveDate: '2026-10-15T09:00:00.000Z',
    updatedBy: 'Store Administrator',
    notes: 'Monthly opening rate (manual entry)',
    createdAt: '2026-10-15T09:00:00.000Z',
  },
  {
    id: 'rate-g22-hist2',
    material: 'Gold',
    purity: '22K',
    ratePerUnit: 7085,
    unit: 'gram',
    source: 'manual',
    effectiveDate: '2026-11-18T09:00:00.000Z',
    updatedBy: 'Store Administrator',
    notes: 'Festive season revision (manual entry)',
    createdAt: '2026-11-18T09:00:00.000Z',
  },
  {
    id: 'rate-g24-cur',
    material: 'Gold',
    purity: '24K',
    ratePerUnit: 7850,
    unit: 'gram',
    source: 'manual',
    effectiveDate: '2026-12-25T09:30:00.000Z',
    updatedBy: 'Store Administrator',
    notes: 'Current 999 fine gold rate (manual entry)',
    createdAt: '2026-12-25T09:30:00.000Z',
  },
  {
    id: 'rate-g22-cur',
    material: 'Gold',
    purity: '22K',
    ratePerUnit: 7200,
    unit: 'gram',
    source: 'manual',
    effectiveDate: '2026-12-25T09:30:00.000Z',
    updatedBy: 'Store Administrator',
    notes: 'Current 916 hallmarked gold rate (manual entry)',
    createdAt: '2026-12-25T09:30:00.000Z',
  },
  {
    id: 'rate-g18-cur',
    material: 'Gold',
    purity: '18K',
    ratePerUnit: 5890,
    unit: 'gram',
    source: 'manual',
    effectiveDate: '2026-12-25T09:30:00.000Z',
    updatedBy: 'Store Administrator',
    notes: 'Current 750 gold rate (manual entry)',
    createdAt: '2026-12-25T09:30:00.000Z',
  },
  {
    id: 'rate-s925-cur',
    material: 'Silver',
    purity: '925',
    ratePerUnit: 98,
    unit: 'gram',
    source: 'manual',
    effectiveDate: '2026-12-25T09:30:00.000Z',
    updatedBy: 'Store Administrator',
    notes: 'Sterling silver benchmark (manual entry)',
    createdAt: '2026-12-25T09:30:00.000Z',
  },
  {
    id: 'rate-s999-cur',
    material: 'Silver',
    purity: '999',
    ratePerUnit: 108,
    unit: 'gram',
    source: 'manual',
    effectiveDate: '2026-12-25T09:30:00.000Z',
    updatedBy: 'Store Administrator',
    notes: 'Fine silver benchmark (manual entry)',
    createdAt: '2026-12-25T09:30:00.000Z',
  },
  {
    id: 'rate-pt950-cur',
    material: 'Platinum',
    purity: '950',
    ratePerUnit: 3350,
    unit: 'gram',
    source: 'manual',
    effectiveDate: '2026-12-25T09:30:00.000Z',
    updatedBy: 'Store Administrator',
    notes: 'Pt950 benchmark (manual entry)',
    createdAt: '2026-12-25T09:30:00.000Z',
  },
  {
    id: 'rate-pt900-cur',
    material: 'Platinum',
    purity: '900',
    ratePerUnit: 3120,
    unit: 'gram',
    source: 'manual',
    effectiveDate: '2026-12-25T09:30:00.000Z',
    updatedBy: 'Store Administrator',
    notes: 'Pt900 benchmark (manual entry)',
    createdAt: '2026-12-25T09:30:00.000Z',
  },
  {
    id: 'rate-d-cur',
    material: 'Diamond',
    purity: 'VS1-G',
    ratePerUnit: 145000,
    unit: 'carat',
    source: 'manual',
    effectiveDate: '2026-12-25T09:30:00.000Z',
    updatedBy: 'Store Administrator',
    notes: 'Reference natural diamond guide per carat (manual entry)',
    createdAt: '2026-12-25T09:30:00.000Z',
  },
];

export const SEED_JEWELLERY: JewelleryItem[] = [
  {
    id: 'jwl-1001', designId: 'AUR-G-101', name: 'Sovereign Heritage Layered Necklace', material: 'Gold', category: 'Necklaces',
    description: 'Three-tier 22K yellow gold ceremonial necklace featuring hand-granulated beads, uncut polki accents, and delicate pearl drops.',
    imageUrl: IMG_GOLD_NECKLACE, hsnCode: '7113', grossWeightGrams: 56.4, netMetalWeightGrams: 52.0, stoneWeightGrams: 4.4, purity: '22K',
    makingChargeType: 'per_gram', makingChargeValue: 680, wastagePercentage: 9.5, stoneValue: 28500, quantity: 3, isAvailable: true, isArchived: false, featured: true,
    tags: ['bridal', 'heritage', 'layered', 'ceremonial', 'traditional'], createdAt: '2026-08-12T10:00:00.000Z', updatedAt: '2026-12-10T12:00:00.000Z',
  },
  {
    id: 'jwl-1002', designId: 'AUR-G-102', name: 'Meera Carved Collar Necklace', material: 'Gold', category: 'Necklaces',
    description: 'Architectural 22K gold collar necklace with satin-brushed facets designed to sit gracefully along the collarbone.',
    imageUrl: IMG_HERO_ATELIER, hsnCode: '7113', grossWeightGrams: 22.8, netMetalWeightGrams: 22.8, stoneWeightGrams: 0, purity: '22K',
    makingChargeType: 'per_gram', makingChargeValue: 620, wastagePercentage: 8.5, stoneValue: 0, quantity: 4, isAvailable: true, isArchived: false, featured: true,
    tags: ['contemporary', 'statement', 'minimal', 'gold'], createdAt: '2026-09-05T11:20:00.000Z', updatedAt: '2026-12-11T14:00:00.000Z',
  },
  {
    id: 'jwl-1003', designId: 'AUR-G-103', name: 'Aarav Fine Link Chain Necklace', material: 'Gold', category: 'Necklaces',
    description: 'Supple 22K everyday necklace with sculpted gold links and a secure S-clasp for effortless layering.',
    imageUrl: IMG_GOLD_NECKLACE, hsnCode: '7113', grossWeightGrams: 19.2, netMetalWeightGrams: 19.2, stoneWeightGrams: 0, purity: '22K',
    makingChargeType: 'percentage', makingChargeValue: 10, wastagePercentage: 7, stoneValue: 0, quantity: 6, isAvailable: true, isArchived: false, featured: false,
    tags: ['daily wear', 'lightweight', 'classic', 'gold'], createdAt: '2026-09-22T09:15:00.000Z', updatedAt: '2026-12-02T16:30:00.000Z',
  },
  {
    id: 'jwl-1004', designId: 'AUR-G-104', name: 'Zoya Floral Filigree Bangles (Pair)', material: 'Gold', category: 'Bangles',
    description: 'Matched pair of hinged 22K yellow gold bangles carved with botanical latticework and beaded rims.',
    imageUrl: IMG_GOLD_BANGLES, hsnCode: '7113', grossWeightGrams: 34.5, netMetalWeightGrams: 34.5, stoneWeightGrams: 0, purity: '22K',
    makingChargeType: 'per_gram', makingChargeValue: 590, wastagePercentage: 9, stoneValue: 0, quantity: 5, isAvailable: true, isArchived: false, featured: true,
    tags: ['bangles', 'filigree', 'bridal', 'festive'], createdAt: '2026-07-19T14:00:00.000Z', updatedAt: '2026-12-05T10:15:00.000Z',
  },
  {
    id: 'jwl-1005', designId: 'AUR-G-105', name: 'Vira Everyday Band Ring', material: 'Gold', category: 'Rings',
    description: 'Lightweight 18K warm yellow gold comfort-fit band with knife-edge profiling for everyday wear.',
    imageUrl: IMG_HERO_ATELIER, hsnCode: '7113', grossWeightGrams: 3.8, netMetalWeightGrams: 3.8, stoneWeightGrams: 0, purity: '18K',
    makingChargeType: 'fixed', makingChargeValue: 3200, wastagePercentage: 6, stoneValue: 0, quantity: 9, isAvailable: true, isArchived: false, featured: false,
    tags: ['lightweight', 'daily wear', 'minimal', 'ring'], createdAt: '2026-10-08T13:00:00.000Z', updatedAt: '2026-12-09T09:40:00.000Z',
  },
  {
    id: 'jwl-1006', designId: 'AUR-G-106', name: 'Kavya Textured Signet Ring', material: 'Gold', category: 'Rings',
    description: 'Refined 22K brushed gold ring crafted with a soft dome profile suited for daily and occasion wear.',
    imageUrl: IMG_GOLD_BANGLES, hsnCode: '7113', grossWeightGrams: 6.4, netMetalWeightGrams: 6.4, stoneWeightGrams: 0, purity: '22K',
    makingChargeType: 'per_gram', makingChargeValue: 540, wastagePercentage: 7.5, stoneValue: 0, quantity: 2, isAvailable: true, isArchived: false, featured: false,
    tags: ['lightweight', 'daily wear', 'textured', 'ring'], createdAt: '2026-10-21T15:30:00.000Z', updatedAt: '2026-12-14T11:00:00.000Z',
  },
  {
    id: 'jwl-1007', designId: 'AUR-G-107', name: 'Nisha Heritage Rope Chain', material: 'Gold', category: 'Chains',
    description: 'Precision-twisted 22K yellow gold rope chain with high-polish facets and sturdy lobster clasp.',
    imageUrl: IMG_GOLD_NECKLACE, hsnCode: '7113', grossWeightGrams: 16.5, netMetalWeightGrams: 16.5, stoneWeightGrams: 0, purity: '22K',
    makingChargeType: 'per_gram', makingChargeValue: 480, wastagePercentage: 6.5, stoneValue: 0, quantity: 7, isAvailable: true, isArchived: false, featured: false,
    tags: ['chain', 'daily wear', 'classic'], createdAt: '2026-11-02T10:10:00.000Z', updatedAt: '2026-12-08T10:10:00.000Z',
  },
  {
    id: 'jwl-1008', designId: 'AUR-G-108', name: 'Devika Bridal Mangalsutra', material: 'Gold', category: 'Mangalsutra',
    description: 'Classic 22K gold mangalsutra strung with fine black onyx beads and a sculpted lotus central motif.',
    imageUrl: IMG_GOLD_NECKLACE, hsnCode: '7113', grossWeightGrams: 24.0, netMetalWeightGrams: 21.6, stoneWeightGrams: 2.4, purity: '22K',
    makingChargeType: 'per_gram', makingChargeValue: 640, wastagePercentage: 9, stoneValue: 4200, quantity: 2, isAvailable: true, isArchived: false, featured: false,
    tags: ['mangalsutra', 'bridal', 'traditional'], createdAt: '2026-11-12T12:00:00.000Z', updatedAt: '2026-12-16T09:00:00.000Z',
  },
  {
    id: 'jwl-1009', designId: 'AUR-G-109', name: 'Sora 24K Collector Coin Pendant', material: 'Gold', category: 'Pendants',
    description: 'Pure 24K fine gold medallion pendant framed in an understated bezel setting.',
    imageUrl: IMG_GOLD_BANGLES, hsnCode: '7113', grossWeightGrams: 8.0, netMetalWeightGrams: 8.0, stoneWeightGrams: 0, purity: '24K',
    makingChargeType: 'fixed', makingChargeValue: 4500, wastagePercentage: 3.5, stoneValue: 0, quantity: 4, isAvailable: true, isArchived: false, featured: false,
    tags: ['investment', '24k', 'pendant', 'pure gold'], createdAt: '2026-11-28T11:00:00.000Z', updatedAt: '2026-12-18T11:00:00.000Z',
  },
  {
    id: 'jwl-1010', designId: 'AUR-G-110', name: 'Tara Delicate Drop Earrings', material: 'Gold', category: 'Earrings',
    description: 'Light-catching 22K gold drop earrings engineered for comfortable all-day wear.',
    imageUrl: IMG_GOLD_BANGLES, hsnCode: '7113', grossWeightGrams: 7.2, netMetalWeightGrams: 7.2, stoneWeightGrams: 0, purity: '22K',
    makingChargeType: 'per_gram', makingChargeValue: 550, wastagePercentage: 8, stoneValue: 0, quantity: 0, isAvailable: false, isArchived: false, featured: false,
    tags: ['earrings', 'lightweight', 'daily wear'], createdAt: '2026-08-30T14:00:00.000Z', updatedAt: '2026-12-19T14:00:00.000Z',
  },
  {
    id: 'jwl-2001', designId: 'AUR-S-201', name: 'Ila Woven Sterling Cuff Bracelet', material: 'Silver', category: 'Bracelets',
    description: 'Hand-braided 925 sterling silver open cuff bracelet inspired by classic coastal knotwork.',
    imageUrl: IMG_SILVER_BRACELET, hsnCode: '7113', grossWeightGrams: 28.4, netMetalWeightGrams: 28.4, stoneWeightGrams: 0, purity: '925',
    makingChargeType: 'fixed', makingChargeValue: 1850, wastagePercentage: 5, stoneValue: 0, quantity: 8, isAvailable: true, isArchived: false, featured: true,
    tags: ['sterling', 'bracelet', 'woven', 'minimal'], createdAt: '2026-09-14T10:30:00.000Z', updatedAt: '2026-12-12T10:30:00.000Z',
  },
  {
    id: 'jwl-2002', designId: 'AUR-S-202', name: 'Anika Braided Everyday Bracelet', material: 'Silver', category: 'Bracelets',
    description: 'Slender 925 sterling silver cuff balanced around 15 grams for effortless stacking and daily wear.',
    imageUrl: IMG_SILVER_BRACELET, hsnCode: '7113', grossWeightGrams: 15.2, netMetalWeightGrams: 15.2, stoneWeightGrams: 0, purity: '925',
    makingChargeType: 'fixed', makingChargeValue: 1200, wastagePercentage: 4.5, stoneValue: 0, quantity: 11, isAvailable: true, isArchived: false, featured: false,
    tags: ['lightweight', 'daily wear', 'silver', 'bracelet'], createdAt: '2026-10-03T09:00:00.000Z', updatedAt: '2026-12-11T09:00:00.000Z',
  },
  {
    id: 'jwl-2003', designId: 'AUR-S-203', name: 'Rhea Fine Curb Silver Chain', material: 'Silver', category: 'Chains',
    description: 'Italian-finished 925 sterling silver curb chain with anti-tarnish rhodium polish.',
    imageUrl: IMG_SILVER_BRACELET, hsnCode: '7113', grossWeightGrams: 18.0, netMetalWeightGrams: 18.0, stoneWeightGrams: 0, purity: '925',
    makingChargeType: 'fixed', makingChargeValue: 950, wastagePercentage: 4, stoneValue: 0, quantity: 14, isAvailable: true, isArchived: false, featured: false,
    tags: ['chain', 'daily wear', 'sterling'], createdAt: '2026-10-18T11:45:00.000Z', updatedAt: '2026-12-15T11:45:00.000Z',
  },
  {
    id: 'jwl-2004', designId: 'AUR-S-204', name: 'Mira Heritage Anklets (Pair)', material: 'Silver', category: 'Anklets',
    description: 'Pure 999 fine silver anklets finished with subtle satin ghungroo accents.',
    imageUrl: IMG_SILVER_BRACELET, hsnCode: '7113', grossWeightGrams: 36.0, netMetalWeightGrams: 36.0, stoneWeightGrams: 0, purity: '999',
    makingChargeType: 'fixed', makingChargeValue: 1600, wastagePercentage: 5.5, stoneValue: 0, quantity: 2, isAvailable: true, isArchived: false, featured: false,
    tags: ['anklets', 'traditional', 'fine silver'], createdAt: '2026-11-19T13:15:00.000Z', updatedAt: '2026-12-17T13:15:00.000Z',
  },
  {
    id: 'jwl-3001', designId: 'AUR-P-301', name: 'Vespera Minimalist Platinum Pendant', material: 'Platinum', category: 'Pendants',
    description: 'Sleek Pt950 bezel-set drop pendant suspended on a whisper-fine architectural cable chain.',
    imageUrl: IMG_PLATINUM_PENDANT, hsnCode: '7113', grossWeightGrams: 7.4, netMetalWeightGrams: 7.2, stoneWeightGrams: 0.2, purity: '950',
    makingChargeType: 'per_gram', makingChargeValue: 1100, wastagePercentage: 7, stoneValue: 26000, quantity: 4, isAvailable: true, isArchived: false, featured: true,
    tags: ['platinum', 'minimal', 'pendant', 'contemporary'], createdAt: '2026-09-28T16:00:00.000Z', updatedAt: '2026-12-13T16:00:00.000Z',
  },
  {
    id: 'jwl-3002', designId: 'AUR-P-302', name: 'Aurelia Classic Pt950 Band', material: 'Platinum', category: 'Rings',
    description: 'Balanced Pt950 court-profile wedding band hand-finished to a soft mirror sheen.',
    imageUrl: IMG_DIAMOND_RING, hsnCode: '7113', grossWeightGrams: 6.2, netMetalWeightGrams: 6.2, stoneWeightGrams: 0, purity: '950',
    makingChargeType: 'per_gram', makingChargeValue: 950, wastagePercentage: 6, stoneValue: 0, quantity: 5, isAvailable: true, isArchived: false, featured: false,
    tags: ['wedding', 'daily wear', 'ring', 'platinum'], createdAt: '2026-10-29T10:00:00.000Z', updatedAt: '2026-12-15T10:00:00.000Z',
  },
  {
    id: 'jwl-3003', designId: 'AUR-P-303', name: 'Elan Sculpted Platinum Chain', material: 'Platinum', category: 'Chains',
    description: 'Dense, luminous Pt950 box link chain tailored to pair effortlessly with solitaire pendants.',
    imageUrl: IMG_PLATINUM_PENDANT, hsnCode: '7113', grossWeightGrams: 18.6, netMetalWeightGrams: 18.6, stoneWeightGrams: 0, purity: '950',
    makingChargeType: 'percentage', makingChargeValue: 12, wastagePercentage: 6.5, stoneValue: 0, quantity: 2, isAvailable: true, isArchived: false, featured: false,
    tags: ['chain', 'platinum', 'luxury'], createdAt: '2026-12-01T14:20:00.000Z', updatedAt: '2026-12-18T14:20:00.000Z',
  },
  {
    id: 'jwl-4001', designId: 'AUR-D-401', name: 'Lumiere Six-Prong Solitaire Ring', material: 'Diamond', category: 'Rings',
    description: 'Round brilliant natural diamond elevated in a timeless six-prong Pt950 platinum cathedral mount.',
    imageUrl: IMG_DIAMOND_RING, hsnCode: '7113', grossWeightGrams: 4.5, netMetalWeightGrams: 4.1, stoneWeightGrams: 0.4, purity: 'VVS1',
    metalBaseForDiamond: 'Platinum', metalPurityForDiamond: '950',
    diamondDetails: { carat: 2.0, cut: 'Ideal Round Brilliant', clarity: 'VVS1', colour: 'F', setting: 'Six-Prong Cathedral', certification: 'GIA Certified' },
    makingChargeType: 'fixed', makingChargeValue: 18500, wastagePercentage: 5, stoneValue: 385000, quantity: 2, isAvailable: true, isArchived: false, featured: true,
    tags: ['solitaire', 'engagement', 'diamond', 'certified'], createdAt: '2026-08-24T12:00:00.000Z', updatedAt: '2026-12-14T12:00:00.000Z',
  },
  {
    id: 'jwl-4002', designId: 'AUR-D-402', name: 'Celeste Pear Drop Diamond Pendant', material: 'Diamond', category: 'Pendants',
    description: 'Luminous pear-cut natural diamond framed in a minimal platinum bezel on a fine chain.',
    imageUrl: IMG_PLATINUM_PENDANT, hsnCode: '7113', grossWeightGrams: 4.8, netMetalWeightGrams: 4.48, stoneWeightGrams: 0.32, purity: 'VS1',
    metalBaseForDiamond: 'Platinum', metalPurityForDiamond: '950',
    diamondDetails: { carat: 1.6, cut: 'Excellent Pear', clarity: 'VS1', colour: 'G', setting: 'Full Bezel', certification: 'IGI Certified' },
    makingChargeType: 'fixed', makingChargeValue: 14000, wastagePercentage: 5, stoneValue: 242000, quantity: 3, isAvailable: true, isArchived: false, featured: true,
    tags: ['diamond', 'pendant', 'minimal', 'gift'], createdAt: '2026-10-12T15:00:00.000Z', updatedAt: '2026-12-15T15:00:00.000Z',
  },
  {
    id: 'jwl-4003', designId: 'AUR-D-403', name: 'Aria Brilliant Diamond Stud Earrings', material: 'Diamond', category: 'Earrings',
    description: 'Matched pair of round brilliant diamond studs crafted in 18K white gold four-prong baskets.',
    imageUrl: IMG_DIAMOND_RING, hsnCode: '7113', grossWeightGrams: 3.1, netMetalWeightGrams: 2.86, stoneWeightGrams: 0.24, purity: 'VVS2',
    metalBaseForDiamond: 'Gold', metalPurityForDiamond: '18K',
    diamondDetails: { carat: 1.2, cut: 'Excellent Round', clarity: 'VVS2', colour: 'E', setting: 'Four-Prong Martini', certification: 'GIA Certified' },
    makingChargeType: 'fixed', makingChargeValue: 11500, wastagePercentage: 4.5, stoneValue: 198000, quantity: 5, isAvailable: true, isArchived: false, featured: false,
    tags: ['diamond', 'earrings', 'daily wear', 'studs'], createdAt: '2026-11-22T09:45:00.000Z', updatedAt: '2026-12-19T09:45:00.000Z',
  },
];

export const SEED_CUSTOMERS: CustomerRecord[] = [
  {
    id: 'cust-1', customerId: 'CUS-1001', name: 'Ananya Deshmukh', email: 'ananya.d@example.com', phone: '+91 98201 44512',
    address: '14 Pali Hill, Bandra West, Mumbai', stateName: 'Maharashtra', stateCode: '27',
    savedDesignIds: ['AUR-G-101', 'AUR-D-401'], preferredMaterial: 'Gold', registeredAt: '2026-09-10T10:00:00.000Z',
  },
  {
    id: 'cust-2', customerId: 'CUS-1002', name: 'Rohan Kulkarni', email: 'rohan.k@example.com', phone: '+91 98112 77834',
    address: '82 Koregaon Park, Pune', stateName: 'Maharashtra', stateCode: '27',
    savedDesignIds: ['AUR-P-301'], preferredMaterial: 'Platinum', registeredAt: '2026-10-22T14:30:00.000Z',
  },
  {
    id: 'cust-3', customerId: 'CUS-1003', name: 'Meera Nair', email: 'meera.n@example.com', phone: '+91 97450 22319',
    address: '29 Indiranagar, Bengaluru', stateName: 'Karnataka', stateCode: '29',
    savedDesignIds: ['AUR-S-201', 'AUR-D-402'], preferredMaterial: 'Diamond', registeredAt: '2026-11-30T11:15:00.000Z',
  },
];

export const SEED_SUPPLIERS: SupplierRecord[] = [
  {
    id: 'sup-1', supplierId: 'SUP-1001', name: 'Zaveri Bullion & Refiners', contactPerson: 'Rajesh Sanghvi',
    phone: '+91 98200 11223', email: 'orders@zaveribullion.example', address: '18 Dhanji Street, Zaveri Bazaar, Mumbai',
    gstin: '27AABZ9988K1Z2', stateName: 'Maharashtra', stateCode: '27', notes: 'Primary 22K & 24K hallmarked bullion supplier',
    createdAt: '2026-07-01T09:00:00.000Z',
  },
  {
    id: 'sup-2', supplierId: 'SUP-1002', name: 'Surat Diamond Guild', contactPerson: 'Pranav Shah',
    phone: '+91 98791 33445', email: 'sales@suratguild.example', address: '405 Varachha Diamond Park, Surat',
    gstin: '24AADCS5521H1Z9', stateName: 'Gujarat', stateCode: '24', notes: 'GIA & IGI certified natural solitaire supplier',
    createdAt: '2026-08-15T11:00:00.000Z',
  },
];

export const SEED_HISTORY: InventoryHistoryRecord[] = [
  {
    id: 'hist-1', jewelleryId: 'jwl-1001', designId: 'AUR-G-101', jewelleryName: 'Sovereign Heritage Layered Necklace',
    action: 'created', newQuantity: 3, note: 'Initial catalogue induction', performedBy: 'System Seed', timestamp: '2026-08-12T10:00:00.000Z',
  },
  {
    id: 'hist-2', jewelleryId: 'jwl-1006', designId: 'AUR-G-106', jewelleryName: 'Kavya Textured Signet Ring',
    action: 'stock_adjusted', previousQuantity: 5, newQuantity: 2, note: 'Showroom allocation update', performedBy: 'Store Administrator', timestamp: '2026-12-14T11:00:00.000Z',
  },
  {
    id: 'hist-3', jewelleryId: 'jwl-1010', designId: 'AUR-G-110', jewelleryName: 'Tara Delicate Drop Earrings',
    action: 'stock_adjusted', previousQuantity: 2, newQuantity: 0, note: 'Marked out of stock after final showroom piece sold', performedBy: 'Store Administrator', timestamp: '2026-12-19T14:00:00.000Z',
  },
  {
    id: 'hist-4', jewelleryId: 'jwl-4003', designId: 'AUR-D-403', jewelleryName: 'Aria Brilliant Diamond Stud Earrings',
    action: 'created', newQuantity: 5, note: 'Added certified batch to inventory', performedBy: 'Store Administrator', timestamp: '2026-11-22T09:45:00.000Z',
  },
];

// Build strictly balanced opening financial ledger records
function buildSeedFinancials() {
  const journalEntries: JournalEntryRecord[] = [];
  const gstRecords: GstRecord[] = [];
  const payments: PaymentRecord[] = [];

  const post = (
    id: string,
    entryNumber: string,
    date: string,
    narration: string,
    referenceType: JournalEntryRecord['referenceType'],
    referenceId: string,
    referenceNumber: string,
    rawLines: Array<{ accountCode: string; debit?: number; credit?: number; memo?: string }>
  ) => {
    const built = buildBalancedJournalLines(rawLines, SEED_ACCOUNTS);
    journalEntries.push({
      id,
      entryNumber,
      date,
      narration,
      referenceType,
      referenceId,
      referenceNumber,
      lines: built.lines,
      totalDebit: built.totalDebit,
      totalCredit: built.totalCredit,
      createdBy: 'System Seed',
      createdAt: date,
    });
  };

  // 1. Opening Capital & Balances (2026-11-01)
  post('je-open', 'JE-2026-0001', '2026-11-01T09:00:00.000Z', 'Opening balances for cash, bank, and showroom inventory', 'manual', 'open-1', 'OPEN-2026', [
    { accountCode: '1001', debit: 250000, memo: 'Opening cash in hand' },
    { accountCode: '1002', debit: 1850000, memo: 'Opening HDFC bank balance' },
    { accountCode: '1200', debit: 8200000, memo: 'Opening jewellery inventory stock' },
    { accountCode: '3001', credit: 10300000, memo: "Owner's initial capital" },
  ]);

  // 2. Sample Supplier Purchase (Intra-state 22K bullion)
  const pur1: PurchaseRecord = {
    id: 'pur-1',
    purchaseNumber: 'PUR-2026-0001',
    purchaseDate: '2026-12-10T10:30:00.000Z',
    supplierInvoiceRef: 'ZBR-8841',
    supplierId: 'sup-1',
    supplierName: 'Zaveri Bullion & Refiners',
    supplierGstin: '27AABZ9988K1Z2',
    supplyType: 'intra_state',
    description: '22K Hallmarked Gold Bullion Lot (50g)',
    material: 'Gold',
    purity: '22K',
    weightGrams: 50,
    ratePerGram: 6950,
    taxableAmount: 347500,
    gstRate: 3,
    cgstAmount: 5212.5,
    sgstAmount: 5212.5,
    igstAmount: 0,
    totalAmount: 357925,
    paidAmount: 200000,
    balanceDue: 157925,
    paymentStatus: 'partial',
    dueDate: '2027-01-09T10:30:00.000Z',
    journalEntryId: 'je-pur-1',
    createdBy: 'Store Administrator',
    createdAt: '2026-12-10T10:30:00.000Z',
  };
  post('je-pur-1', 'JE-2026-0002', pur1.purchaseDate, `Purchase ${pur1.purchaseNumber} from ${pur1.supplierName}`, 'purchase', pur1.id, pur1.purchaseNumber, [
    { accountCode: '1200', debit: pur1.taxableAmount },
    { accountCode: '1301', debit: pur1.cgstAmount },
    { accountCode: '1302', debit: pur1.sgstAmount },
    { accountCode: '1002', credit: 200000, memo: 'Part bank payment' },
    { accountCode: '2001', credit: 157925, memo: 'Balance payable to supplier' },
  ]);
  gstRecords.push({
    id: 'gst-pur-1', date: pur1.purchaseDate, direction: 'input', sourceType: 'purchase', sourceId: pur1.id,
    documentNumber: pur1.purchaseNumber, partyName: pur1.supplierName, partyGstin: pur1.supplierGstin,
    hsnCode: '7108', supplyType: 'intra_state', taxableAmount: pur1.taxableAmount, gstRate: 3,
    cgstAmount: pur1.cgstAmount, sgstAmount: pur1.sgstAmount, igstAmount: 0, totalTax: 10425,
  });
  payments.push({
    id: 'pay-sup-1', receiptNumber: 'PAY-2026-0001', paymentDate: pur1.purchaseDate, direction: 'payout',
    partyType: 'supplier', partyId: pur1.supplierId, partyName: pur1.supplierName, referenceType: 'purchase',
    referenceId: pur1.id, referenceNumber: pur1.purchaseNumber, method: 'Bank', amount: 200000,
    transactionRef: 'NEFT-ZBR-1210', notes: 'Initial settlement against bullion lot', recordedBy: 'Store Administrator', createdAt: pur1.purchaseDate,
  });

  // 3. Sample Customer Invoice 1 (Intra-state Maharashtra, partial payment)
  const inv1Line = calculateInvoiceLine({
    jewelleryId: 'jwl-1002', designId: 'AUR-G-102', name: 'Meera Carved Collar Necklace', hsnCode: '7113',
    material: 'Gold', purity: '22K', quantity: 1, grossWeightGrams: 22.8, stoneWeightGrams: 0,
    ratePerGram: 7200, wastagePercentage: 8.5, makingChargeType: 'per_gram', makingChargeInput: 620,
    stoneValue: 0, discountAmount: 2000, gstRate: 3,
  }, 'intra_state');
  const inv1Totals = calculateInvoiceTotals([inv1Line]);
  const inv1: InvoiceRecord = {
    id: 'inv-1', invoiceNumber: 'AUR-INV-1001', invoiceDate: '2026-12-20T12:15:00.000Z', dueDate: '2027-01-05T12:15:00.000Z',
    customerId: 'cust-1', customerName: 'Ananya Deshmukh', customerPhone: '+91 98201 44512',
    customerAddress: '14 Pali Hill, Bandra West, Mumbai', customerState: 'Maharashtra', customerStateCode: '27',
    supplyType: 'intra_state', items: [inv1Line], ...inv1Totals,
    paidAmount: 150000, balanceDue: Math.round((inv1Totals.grandTotal - 150000) * 100) / 100, paymentStatus: 'partial',
    journalEntryId: 'je-inv-1', notes: 'Balance payable upon final hallmark verification.', createdBy: 'Store Administrator', createdAt: '2026-12-20T12:15:00.000Z',
  };
  post('je-inv-1', 'JE-2026-0003', inv1.invoiceDate, `Sales invoice ${inv1.invoiceNumber} — ${inv1.customerName}`, 'invoice', inv1.id, inv1.invoiceNumber, [
    { accountCode: '1002', debit: 150000, memo: 'UPI receipt at billing' },
    { accountCode: '1100', debit: inv1.balanceDue, memo: 'Balance due from customer' },
    { accountCode: '4001', credit: inv1.taxableTotal },
    { accountCode: '2201', credit: inv1.cgstTotal },
    { accountCode: '2202', credit: inv1.sgstTotal },
    ...(inv1.roundOff > 0 ? [{ accountCode: '4009', credit: inv1.roundOff, memo: 'Round off' }] : inv1.roundOff < 0 ? [{ accountCode: '5109', debit: Math.abs(inv1.roundOff), memo: 'Round off' }] : []),
    { accountCode: '5001', debit: inv1.totalCogs, memo: 'Cost of jewellery sold' },
    { accountCode: '1200', credit: inv1.totalCogs, memo: 'Inventory reduction on sale' },
  ]);
  gstRecords.push({
    id: 'gst-inv-1', date: inv1.invoiceDate, direction: 'output', sourceType: 'invoice', sourceId: inv1.id,
    documentNumber: inv1.invoiceNumber, partyName: inv1.customerName, hsnCode: '7113', supplyType: 'intra_state',
    taxableAmount: inv1.taxableTotal, gstRate: 3, cgstAmount: inv1.cgstTotal, sgstAmount: inv1.sgstTotal, igstAmount: 0, totalTax: inv1.gstTotal,
  });
  payments.push({
    id: 'pay-inv-1', receiptNumber: 'RCP-2026-0001', paymentDate: inv1.invoiceDate, direction: 'receipt',
    partyType: 'customer', partyId: inv1.customerId, partyName: inv1.customerName, referenceType: 'invoice',
    referenceId: inv1.id, referenceNumber: inv1.invoiceNumber, method: 'UPI', amount: 150000,
    transactionRef: 'UPI-63551290', notes: 'Part payment on invoice', recordedBy: 'Store Administrator', createdAt: inv1.invoiceDate,
  });

  // 4. Sample Expense (Showroom Rent paid via Bank)
  const exp1: ExpenseRecord = {
    id: 'exp-1', voucherNumber: 'EXP-2026-0001', date: '2026-12-05T11:00:00.000Z', kind: 'expense',
    category: 'Showroom Rent', description: 'December 2026 showroom lease payment', vendorOrSource: 'Heritage Arcade Trust',
    paymentMethod: 'Bank', amount: 45000, gstAmount: 0, totalAmount: 45000, referenceNo: 'RENT-DEC26',
    journalEntryId: 'je-exp-1', recordedBy: 'Store Administrator', createdAt: '2026-12-05T11:00:00.000Z',
  };
  post('je-exp-1', 'JE-2026-0004', exp1.date, `Expense ${exp1.voucherNumber}: ${exp1.description}`, 'expense', exp1.id, exp1.voucherNumber, [
    { accountCode: '5101', debit: 45000 },
    { accountCode: '1002', credit: 45000 },
  ]);

  const exp2: ExpenseRecord = {
    id: 'exp-2', voucherNumber: 'EXP-2026-0002', date: '2026-12-18T15:30:00.000Z', kind: 'expense',
    category: 'Hallmark & Assay Fees', description: 'BIS HUID hallmarking batch charges', vendorOrSource: 'Mumbai Assay Centre',
    paymentMethod: 'Cash', amount: 4200, gstAmount: 0, totalAmount: 4200, referenceNo: 'HUID-442',
    journalEntryId: 'je-exp-2', recordedBy: 'Store Administrator', createdAt: '2026-12-18T15:30:00.000Z',
  };
  post('je-exp-2', 'JE-2026-0005', exp2.date, `Expense ${exp2.voucherNumber}: ${exp2.description}`, 'expense', exp2.id, exp2.voucherNumber, [
    { accountCode: '5104', debit: 4200 },
    { accountCode: '1001', credit: 4200 },
  ]);

  const auditLogs: AuditLogRecord[] = [
    {
      id: 'aud-1', timestamp: '2026-12-20T12:15:00.000Z', actorName: 'Store Administrator', actorEmail: 'system', actorRole: 'admin',
      action: 'invoice.created', entityType: 'Invoice', entityId: inv1.id, summary: `Created GST tax invoice ${inv1.invoiceNumber} (${inv1.grandTotal})`,
    },
    {
      id: 'aud-2', timestamp: '2026-12-10T10:30:00.000Z', actorName: 'Store Administrator', actorEmail: 'system', actorRole: 'admin',
      action: 'purchase.created', entityType: 'Purchase', entityId: pur1.id, summary: `Recorded bullion purchase ${pur1.purchaseNumber} from ${pur1.supplierName}`,
    },
  ];

  return {
    invoices: [inv1],
    purchases: [pur1],
    payments,
    expenses: [exp1, exp2],
    journalEntries,
    gstRecords,
    auditLogs,
  };
}

const seedFin = buildSeedFinancials();
export const SEED_INVOICES = seedFin.invoices;
export const SEED_PURCHASES = seedFin.purchases;
export const SEED_PAYMENTS = seedFin.payments;
export const SEED_EXPENSES = seedFin.expenses;
export const SEED_JOURNAL_ENTRIES = seedFin.journalEntries;
export const SEED_GST_RECORDS = seedFin.gstRecords;
export const SEED_AUDIT_LOGS = seedFin.auditLogs;
