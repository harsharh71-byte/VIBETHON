import mongoose, { Schema } from 'mongoose';

const UserSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['admin', 'customer'], default: 'customer', index: true },
    status: { type: String, enum: ['active', 'inactive'], default: 'active' },
    phone: { type: String, trim: true },
  },
  { timestamps: true }
);

const CustomerSchema = new Schema(
  {
    customerId: { type: String, required: true, unique: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User' },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    phone: { type: String, default: '', trim: true },
    savedDesignIds: [{ type: String }],
    preferredMaterial: { type: String, enum: ['Gold', 'Silver', 'Platinum', 'Diamond'] },
    registeredAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

const MaterialSchema = new Schema(
  {
    name: { type: String, enum: ['Gold', 'Silver', 'Platinum', 'Diamond'], required: true, unique: true },
    description: { type: String, default: '' },
    purities: [{ type: String }],
    allowedCategories: [{ type: String }],
    measurementUnit: { type: String, enum: ['grams', 'carats'], required: true },
  },
  { timestamps: true }
);

const CategorySchema = new Schema(
  {
    name: { type: String, required: true, unique: true },
    description: { type: String, default: '' },
    materials: [{ type: String }],
  },
  { timestamps: true }
);

const JewellerySchema = new Schema(
  {
    designId: { type: String, required: true, unique: true, uppercase: true, trim: true, index: true },
    name: { type: String, required: true, trim: true },
    material: {
      type: String,
      enum: ['Gold', 'Silver', 'Platinum', 'Diamond'],
      required: true,
      index: true,
    },
    category: {
      type: String,
      enum: [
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
      ],
      required: true,
      index: true,
    },
    description: { type: String, required: true },
    imageUrl: { type: String, default: '' },
    grossWeightGrams: { type: Number, required: true, min: 0 },
    netMetalWeightGrams: { type: Number, required: true, min: 0, index: true },
    stoneWeightGrams: { type: Number, default: 0, min: 0 },
    purity: { type: String, required: true, trim: true },
    metalBaseForDiamond: { type: String, enum: ['Gold', 'Platinum', 'Silver'] },
    metalPurityForDiamond: { type: String },
    diamondDetails: {
      carat: { type: Number, min: 0 },
      cut: String,
      clarity: String,
      colour: String,
      setting: String,
      certification: String,
    },
    makingChargeType: { type: String, enum: ['per_gram', 'fixed', 'percentage'], required: true },
    makingChargeValue: { type: Number, required: true, min: 0 },
    wastagePercentage: { type: Number, required: true, min: 0, max: 100 },
    stoneValue: { type: Number, default: 0, min: 0 },
    quantity: { type: Number, required: true, min: 0, index: true },
    isAvailable: { type: Boolean, default: true, index: true },
    isArchived: { type: Boolean, default: false, index: true },
    featured: { type: Boolean, default: false },
    tags: [{ type: String }],
  },
  { timestamps: true }
);

JewellerySchema.index({ material: 1, category: 1, isAvailable: 1, isArchived: 1 });

const MetalRateSchema = new Schema(
  {
    material: {
      type: String,
      enum: ['Gold', 'Silver', 'Platinum', 'Diamond'],
      required: true,
      index: true,
    },
    purity: { type: String, required: true, trim: true },
    ratePerUnit: { type: Number, required: true, min: 0 },
    unit: { type: String, enum: ['gram', 'carat'], required: true },
    source: { type: String, enum: ['manual'], default: 'manual' },
    effectiveDate: { type: Date, required: true, default: Date.now, index: true },
    updatedBy: { type: String, required: true },
    notes: { type: String },
  },
  { timestamps: true }
);

MetalRateSchema.index({ material: 1, purity: 1, effectiveDate: -1 });

const PriceQuoteSchema = new Schema(
  {
    jewelleryId: { type: Schema.Types.ObjectId, ref: 'Jewellery', required: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'Customer' },
    rateSnapshotId: { type: Schema.Types.ObjectId, ref: 'MetalRate' },
    designId: { type: String, required: true, index: true },
    jewelleryName: { type: String, required: true },
    material: { type: String, required: true },
    purity: { type: String, required: true },
    rateUsedPerUnit: { type: Number, required: true },
    rateUnit: { type: String, enum: ['gram', 'carat'], required: true },
    rateEffectiveDate: { type: Date, required: true },
    netMetalWeightGrams: { type: Number, required: true },
    diamondCarat: { type: Number },
    metalValue: { type: Number, required: true },
    wastagePercentage: { type: Number, required: true },
    wastageCharge: { type: Number, required: true },
    makingChargeType: { type: String, required: true },
    makingChargeInput: { type: Number, required: true },
    makingCharges: { type: Number, required: true },
    stoneValue: { type: Number, required: true },
    taxableAmount: { type: Number, required: true },
    taxPercentage: { type: Number, required: true },
    taxAmount: { type: Number, required: true },
    estimatedTotal: { type: Number, required: true },
    disclaimer: { type: String, required: true },
    calculatedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

const InventoryHistorySchema = new Schema(
  {
    jewelleryId: { type: Schema.Types.ObjectId, ref: 'Jewellery', required: true, index: true },
    designId: { type: String, required: true, index: true },
    jewelleryName: { type: String, required: true },
    action: {
      type: String,
      enum: ['created', 'updated', 'stock_adjusted', 'archived', 'restored', 'deleted'],
      required: true,
    },
    previousQuantity: { type: Number },
    newQuantity: { type: Number },
    note: { type: String, default: '' },
    performedBy: { type: String, required: true },
    timestamp: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true }
);

const BusinessSettingsSchema = new Schema(
  {
    storeName: { type: String, default: 'AURELIA AI' },
    tagline: { type: String, default: 'Intelligent Jewellery Management. Smarter Design Discovery.' },
    currencySymbol: { type: String, default: '₹' },
    currencyCode: { type: String, default: 'INR' },
    taxPercentage: { type: Number, default: 3, min: 0, max: 50 },
    weightToleranceGrams: { type: Number, default: 4, min: 0.5, max: 50 },
    diamondCaratTolerance: { type: Number, default: 0.5, min: 0.1, max: 5 },
    lowStockThreshold: { type: Number, default: 3, min: 1 },
    defaultWastagePercentage: { type: Number, default: 8, min: 0, max: 50 },
    priceDisclaimer: { type: String, required: true },
    customerInstruction: { type: String, required: true },
    contactPhone: { type: String, default: '+91 22 4890 2100' },
    contactEmail: { type: String, default: 'concierge@aurelia-atelier.example' },
    showroomAddress: { type: String, default: '42 Heritage Arcade, Zaveri Precinct, Mumbai' },
  },
  { timestamps: true }
);

export const UserModel = mongoose.models.User || mongoose.model('User', UserSchema);
export const CustomerModel = mongoose.models.Customer || mongoose.model('Customer', CustomerSchema);
export const MaterialModel = mongoose.models.Material || mongoose.model('Material', MaterialSchema);
export const CategoryModel = mongoose.models.Category || mongoose.model('Category', CategorySchema);
export const JewelleryModel = mongoose.models.Jewellery || mongoose.model('Jewellery', JewellerySchema);
export const MetalRateModel = mongoose.models.MetalRate || mongoose.model('MetalRate', MetalRateSchema);
export const PriceQuoteModel = mongoose.models.PriceQuote || mongoose.model('PriceQuote', PriceQuoteSchema);
export const InventoryHistoryModel =
  mongoose.models.InventoryHistory || mongoose.model('InventoryHistory', InventoryHistorySchema);
export const BusinessSettingsModel =
  mongoose.models.BusinessSettings || mongoose.model('BusinessSettings', BusinessSettingsSchema);
