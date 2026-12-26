import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';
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
  PriceQuoteRecord,
  PurchaseRecord,
  SupplierRecord,
  UserProfile,
  UserRole,
} from '../../shared/types.ts';
import {
  BusinessSettingsModel,
  CategoryModel,
  CustomerModel,
  InventoryHistoryModel,
  JewelleryModel,
  MaterialModel,
  MetalRateModel,
  PriceQuoteModel,
  UserModel,
} from '../models/schemas.ts';
import {
  SEED_ACCOUNTS,
  SEED_AUDIT_LOGS,
  SEED_CATEGORIES,
  SEED_CUSTOMERS,
  SEED_EXPENSES,
  SEED_GST_RECORDS,
  SEED_HISTORY,
  SEED_INVOICES,
  SEED_JEWELLERY,
  SEED_JOURNAL_ENTRIES,
  SEED_MATERIALS,
  SEED_PAYMENTS,
  SEED_PURCHASES,
  SEED_RATES,
  SEED_SETTINGS,
  SEED_SUPPLIERS,
} from './seedData.ts';

export interface StoredUser extends UserProfile {
  passwordHash: string;
}

interface LocalStoreSchema {
  users: StoredUser[];
  customers: CustomerRecord[];
  suppliers: SupplierRecord[];
  materials: MaterialConfig[];
  categories: CategoryConfig[];
  jewellery: JewelleryItem[];
  rates: MetalRateRecord[];
  quotes: PriceQuoteRecord[];
  history: InventoryHistoryRecord[];
  invoices: InvoiceRecord[];
  purchases: PurchaseRecord[];
  payments: PaymentRecord[];
  expenses: ExpenseRecord[];
  accounts: AccountRecord[];
  journalEntries: JournalEntryRecord[];
  gstRecords: GstRecord[];
  auditLogs: AuditLogRecord[];
  settings: BusinessSettings;
}

const DATA_DIR = path.resolve(process.cwd(), 'server', 'data');
const STORE_PATH = path.join(DATA_DIR, 'aurelia-store.json');

let usingMongo = false;
let initialized = false;
let localCache: LocalStoreSchema | null = null;
let inTransaction = false;

function makeId(prefix = 'id'): string {
  return `${prefix}-${crypto.randomBytes(6).toString('hex')}`;
}

function serializeDoc<T extends Record<string, any>>(doc: any): T {
  if (!doc) return doc;
  const plain = typeof doc.toObject === 'function' ? doc.toObject({ virtuals: true }) : { ...doc };
  const id = plain._id ? String(plain._id) : plain.id;
  delete plain._id;
  delete plain.__v;
  for (const key of Object.keys(plain)) {
    if (plain[key] instanceof Date) {
      plain[key] = plain[key].toISOString();
    }
  }
  return { ...plain, id } as T;
}

function buildFreshSeed(): LocalStoreSchema {
  return {
    users: [],
    customers: structuredClone(SEED_CUSTOMERS),
    suppliers: structuredClone(SEED_SUPPLIERS),
    materials: structuredClone(SEED_MATERIALS),
    categories: structuredClone(SEED_CATEGORIES),
    jewellery: structuredClone(SEED_JEWELLERY),
    rates: structuredClone(SEED_RATES),
    quotes: [],
    history: structuredClone(SEED_HISTORY),
    invoices: structuredClone(SEED_INVOICES),
    purchases: structuredClone(SEED_PURCHASES),
    payments: structuredClone(SEED_PAYMENTS),
    expenses: structuredClone(SEED_EXPENSES),
    accounts: structuredClone(SEED_ACCOUNTS),
    journalEntries: structuredClone(SEED_JOURNAL_ENTRIES),
    gstRecords: structuredClone(SEED_GST_RECORDS),
    auditLogs: structuredClone(SEED_AUDIT_LOGS),
    settings: structuredClone(SEED_SETTINGS),
  };
}

function hydrateMissingCollections(store: Partial<LocalStoreSchema>): LocalStoreSchema {
  let dirty = false;
  const fresh = buildFreshSeed();
  const merged: LocalStoreSchema = {
    users: Array.isArray(store.users) ? store.users : ((dirty = true), []),
    customers: Array.isArray(store.customers) ? store.customers : ((dirty = true), fresh.customers),
    suppliers: Array.isArray(store.suppliers) ? store.suppliers : ((dirty = true), fresh.suppliers),
    materials: Array.isArray(store.materials) ? store.materials : ((dirty = true), fresh.materials),
    categories: Array.isArray(store.categories) ? store.categories : ((dirty = true), fresh.categories),
    jewellery: Array.isArray(store.jewellery) ? store.jewellery : ((dirty = true), fresh.jewellery),
    rates: Array.isArray(store.rates) ? store.rates : ((dirty = true), fresh.rates),
    quotes: Array.isArray(store.quotes) ? store.quotes : ((dirty = true), []),
    history: Array.isArray(store.history) ? store.history : ((dirty = true), fresh.history),
    invoices: Array.isArray(store.invoices) ? store.invoices : ((dirty = true), fresh.invoices),
    purchases: Array.isArray(store.purchases) ? store.purchases : ((dirty = true), fresh.purchases),
    payments: Array.isArray(store.payments) ? store.payments : ((dirty = true), fresh.payments),
    expenses: Array.isArray(store.expenses) ? store.expenses : ((dirty = true), fresh.expenses),
    accounts: Array.isArray(store.accounts) && store.accounts.length > 0 ? store.accounts : ((dirty = true), fresh.accounts),
    journalEntries: Array.isArray(store.journalEntries) ? store.journalEntries : ((dirty = true), fresh.journalEntries),
    gstRecords: Array.isArray(store.gstRecords) ? store.gstRecords : ((dirty = true), fresh.gstRecords),
    auditLogs: Array.isArray(store.auditLogs) ? store.auditLogs : ((dirty = true), fresh.auditLogs),
    settings: store.settings ? { ...fresh.settings, ...store.settings } : ((dirty = true), fresh.settings),
  };
  localCache = merged;
  if (dirty) persistLocalStore();
  return merged;
}

function ensureLocalStore(): LocalStoreSchema {
  if (localCache) return localCache;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (fs.existsSync(STORE_PATH)) {
    try {
      const raw = fs.readFileSync(STORE_PATH, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<LocalStoreSchema>;
      return hydrateMissingCollections(parsed);
    } catch {
      // Fall through to re-seed if file is corrupted
    }
  }
  localCache = buildFreshSeed();
  persistLocalStore();
  return localCache;
}

function persistLocalStore(): void {
  if (!localCache || inTransaction) return;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tempPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(localCache, null, 2), 'utf-8');
  fs.renameSync(tempPath, STORE_PATH);
}

export async function initDatabase(): Promise<'mongodb' | 'local-store'> {
  if (initialized) return usingMongo ? 'mongodb' : 'local-store';

  const uri = process.env.MONGODB_URI?.trim();
  if (uri) {
    try {
      await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
      usingMongo = true;
      await seedMongoIfEmpty();
      initialized = true;
      console.log('Database connected: MongoDB Atlas via Mongoose');
      return 'mongodb';
    } catch (err) {
      console.warn(
        'MONGODB_URI connection failed; falling back to persistent server document store:',
        err instanceof Error ? err.message : String(err)
      );
    }
  }

  ensureLocalStore();
  usingMongo = false;
  initialized = true;
  console.log('Database ready: Persistent server document store (set MONGODB_URI for MongoDB Atlas)');
  return 'local-store';
}

export function getDbMode(): 'mongodb' | 'local-store' {
  return usingMongo ? 'mongodb' : 'local-store';
}

async function seedMongoIfEmpty(): Promise<void> {
  const matCount = await MaterialModel.countDocuments();
  if (matCount === 0) {
    await MaterialModel.insertMany(SEED_MATERIALS.map(({ id: _id, ...rest }) => rest));
  }
  const catCount = await CategoryModel.countDocuments();
  if (catCount === 0) {
    await CategoryModel.insertMany(SEED_CATEGORIES.map(({ id: _id, ...rest }) => rest));
  }
  const settingsCount = await BusinessSettingsModel.countDocuments();
  if (settingsCount === 0) {
    const { id: _id, updatedAt: _u, ...rest } = SEED_SETTINGS;
    await BusinessSettingsModel.create(rest);
  }
  const rateCount = await MetalRateModel.countDocuments();
  if (rateCount === 0) {
    await MetalRateModel.insertMany(SEED_RATES.map(({ id: _id, ...rest }) => rest));
  }
  const jwlCount = await JewelleryModel.countDocuments();
  if (jwlCount === 0) {
    const inserted = await JewelleryModel.insertMany(SEED_JEWELLERY.map(({ id: _id, ...rest }) => rest));
    const designMap = new Map(inserted.map((d: any) => [d.designId, d._id]));
    const histDocs = SEED_HISTORY.filter((h) => designMap.has(h.designId)).map((h) => ({
      jewelleryId: designMap.get(h.designId),
      designId: h.designId,
      jewelleryName: h.jewelleryName,
      action: h.action,
      previousQuantity: h.previousQuantity,
      newQuantity: h.newQuantity,
      note: h.note,
      performedBy: h.performedBy,
      timestamp: h.timestamp,
    }));
    if (histDocs.length > 0) await InventoryHistoryModel.insertMany(histDocs);
  }
  const custCount = await CustomerModel.countDocuments();
  if (custCount === 0) {
    await CustomerModel.insertMany(SEED_CUSTOMERS.map(({ id: _id, ...rest }) => rest));
  }
  // Ensure accounting store collections are hydrated locally for atomic double-entry ledger support
  ensureLocalStore();
}

function nextNumericSuffix(items: string[], regex: RegExp, fallbackStart: number): number {
  let max = fallbackStart - 1;
  for (const val of items) {
    const m = val.match(regex);
    if (m) {
      const n = Number(m[1]);
      if (Number.isFinite(n) && n > max) max = n;
    }
  }
  return max + 1;
}

export const db = {
  /**
   * Run a multi-step financial mutation atomically on the persistent document store.
   * Any thrown error rolls back the entire snapshot cleanly before persisting.
   */
  async runTransaction<T>(fn: () => Promise<T>): Promise<T> {
    const store = ensureLocalStore();
    if (inTransaction) {
      return fn();
    }
    const snapshot = structuredClone(store);
    inTransaction = true;
    try {
      const result = await fn();
      inTransaction = false;
      persistLocalStore();
      return result;
    } catch (err) {
      localCache = snapshot;
      inTransaction = false;
      throw err;
    }
  },

  // --- Sequences ---
  nextInvoiceNumber(prefix = 'AUR-INV-'): string {
    const store = ensureLocalStore();
    const esc = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const num = nextNumericSuffix(
      store.invoices.map((i) => i.invoiceNumber),
      new RegExp(`^${esc}(\\d+)$`),
      1001
    );
    return `${prefix}${num}`;
  },

  nextPurchaseNumber(): string {
    const store = ensureLocalStore();
    const year = new Date().getFullYear();
    const num = nextNumericSuffix(
      store.purchases.map((p) => p.purchaseNumber),
      new RegExp(`^PUR-${year}-(\\d+)$`),
      1
    );
    return `PUR-${year}-${String(num).padStart(4, '0')}`;
  },

  nextReceiptNumber(direction: 'receipt' | 'payout'): string {
    const store = ensureLocalStore();
    const year = new Date().getFullYear();
    const prefix = direction === 'receipt' ? 'RCP' : 'PAY';
    const num = nextNumericSuffix(
      store.payments.map((p) => p.receiptNumber),
      new RegExp(`^${prefix}-${year}-(\\d+)$`),
      1
    );
    return `${prefix}-${year}-${String(num).padStart(4, '0')}`;
  },

  nextExpenseNumber(kind: 'expense' | 'income'): string {
    const store = ensureLocalStore();
    const year = new Date().getFullYear();
    const prefix = kind === 'expense' ? 'EXP' : 'INC';
    const num = nextNumericSuffix(
      store.expenses.map((e) => e.voucherNumber),
      new RegExp(`^${prefix}-${year}-(\\d+)$`),
      1
    );
    return `${prefix}-${year}-${String(num).padStart(4, '0')}`;
  },

  nextJournalNumber(): string {
    const store = ensureLocalStore();
    const year = new Date().getFullYear();
    const num = nextNumericSuffix(
      store.journalEntries.map((j) => j.entryNumber),
      new RegExp(`^JE-${year}-(\\d+)$`),
      1
    );
    return `JE-${year}-${String(num).padStart(4, '0')}`;
  },

  // --- Users ---
  async countAdmins(): Promise<number> {
    if (usingMongo) return UserModel.countDocuments({ role: 'admin' });
    return ensureLocalStore().users.filter((u) => u.role === 'admin').length;
  },

  async listUsers(): Promise<StoredUser[]> {
    if (usingMongo) {
      const docs = await UserModel.find().sort({ createdAt: -1 });
      return docs.map((d) => serializeDoc<StoredUser>(d));
    }
    return [...ensureLocalStore().users].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  },

  async findUserByEmail(email: string): Promise<StoredUser | undefined> {
    const normalized = email.trim().toLowerCase();
    if (usingMongo) {
      const doc = await UserModel.findOne({ email: normalized });
      return doc ? serializeDoc<StoredUser>(doc) : undefined;
    }
    return ensureLocalStore().users.find((u) => u.email.toLowerCase() === normalized);
  },

  async findUserById(id: string): Promise<StoredUser | undefined> {
    if (usingMongo) {
      if (!mongoose.isValidObjectId(id)) return undefined;
      const doc = await UserModel.findById(id);
      return doc ? serializeDoc<StoredUser>(doc) : undefined;
    }
    return ensureLocalStore().users.find((u) => u.id === id);
  },

  async createUser(input: Omit<StoredUser, 'id' | 'createdAt'>): Promise<StoredUser> {
    const normalizedEmail = input.email.trim().toLowerCase();
    if (usingMongo) {
      const doc = await UserModel.create({ ...input, email: normalizedEmail });
      return serializeDoc<StoredUser>(doc);
    }
    const store = ensureLocalStore();
    if (store.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
      const err: any = new Error('An account with this email already exists.');
      err.status = 409;
      throw err;
    }
    const user: StoredUser = {
      ...input,
      email: normalizedEmail,
      id: makeId('usr'),
      createdAt: new Date().toISOString(),
    };
    store.users.push(user);
    persistLocalStore();
    return user;
  },

  async updateUserRole(
    id: string,
    patch: { role?: UserRole; status?: 'active' | 'inactive' }
  ): Promise<StoredUser | undefined> {
    if (usingMongo) {
      if (!mongoose.isValidObjectId(id)) return undefined;
      const doc = await UserModel.findByIdAndUpdate(id, { $set: patch }, { new: true });
      return doc ? serializeDoc<StoredUser>(doc) : undefined;
    }
    const store = ensureLocalStore();
    const idx = store.users.findIndex((u) => u.id === id);
    if (idx === -1) return undefined;
    const updated: StoredUser = {
      ...store.users[idx],
      ...(patch.role ? { role: patch.role } : {}),
      ...(patch.status ? { status: patch.status } : {}),
    };
    store.users[idx] = updated;
    persistLocalStore();
    return updated;
  },

  // --- Customers ---
  async listCustomers(): Promise<CustomerRecord[]> {
    if (usingMongo) {
      const docs = await CustomerModel.find().sort({ registeredAt: -1 });
      return docs.map((d) => serializeDoc<CustomerRecord>(d));
    }
    return [...ensureLocalStore().customers].sort(
      (a, b) => new Date(b.registeredAt).getTime() - new Date(a.registeredAt).getTime()
    );
  },

  async findCustomerById(id: string): Promise<CustomerRecord | undefined> {
    if (usingMongo) {
      if (!mongoose.isValidObjectId(id)) return undefined;
      const doc = await CustomerModel.findById(id);
      return doc ? serializeDoc<CustomerRecord>(doc) : undefined;
    }
    return ensureLocalStore().customers.find((c) => c.id === id);
  },

  async createCustomer(input: Omit<CustomerRecord, 'id' | 'customerId' | 'registeredAt'>): Promise<CustomerRecord> {
    const customerId = `CUS-${1001 + ensureLocalStore().customers.length}`;
    if (usingMongo) {
      const doc = await CustomerModel.create({
        ...input,
        customerId,
        email: input.email.trim().toLowerCase(),
        registeredAt: new Date(),
      });
      return serializeDoc<CustomerRecord>(doc);
    }
    const store = ensureLocalStore();
    const record: CustomerRecord = {
      ...input,
      email: input.email.trim().toLowerCase(),
      id: makeId('cust'),
      customerId,
      registeredAt: new Date().toISOString(),
    };
    store.customers.unshift(record);
    persistLocalStore();
    return record;
  },

  async updateCustomer(id: string, patch: Partial<CustomerRecord>): Promise<CustomerRecord | undefined> {
    const safePatch = { ...patch };
    delete safePatch.id;
    delete safePatch.customerId;
    if (safePatch.email) safePatch.email = safePatch.email.trim().toLowerCase();

    if (usingMongo) {
      if (!mongoose.isValidObjectId(id)) return undefined;
      const doc = await CustomerModel.findByIdAndUpdate(id, { $set: safePatch }, { new: true });
      return doc ? serializeDoc<CustomerRecord>(doc) : undefined;
    }
    const store = ensureLocalStore();
    const idx = store.customers.findIndex((c) => c.id === id);
    if (idx === -1) return undefined;
    const updated: CustomerRecord = { ...store.customers[idx], ...safePatch };
    store.customers[idx] = updated;
    persistLocalStore();
    return updated;
  },

  // --- Suppliers ---
  async listSuppliers(): Promise<SupplierRecord[]> {
    return [...ensureLocalStore().suppliers].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  },

  async findSupplierById(id: string): Promise<SupplierRecord | undefined> {
    return ensureLocalStore().suppliers.find((s) => s.id === id);
  },

  async createSupplier(input: Omit<SupplierRecord, 'id' | 'supplierId' | 'createdAt'>): Promise<SupplierRecord> {
    const store = ensureLocalStore();
    const record: SupplierRecord = {
      ...input,
      id: makeId('sup'),
      supplierId: `SUP-${1001 + store.suppliers.length}`,
      createdAt: new Date().toISOString(),
    };
    store.suppliers.unshift(record);
    persistLocalStore();
    return record;
  },

  async updateSupplier(id: string, patch: Partial<SupplierRecord>): Promise<SupplierRecord | undefined> {
    const store = ensureLocalStore();
    const idx = store.suppliers.findIndex((s) => s.id === id);
    if (idx === -1) return undefined;
    const safePatch = { ...patch };
    delete safePatch.id;
    delete safePatch.supplierId;
    const updated: SupplierRecord = { ...store.suppliers[idx], ...safePatch };
    store.suppliers[idx] = updated;
    persistLocalStore();
    return updated;
  },

  // --- Materials & Categories ---
  async listMaterials(): Promise<MaterialConfig[]> {
    if (usingMongo) {
      const docs = await MaterialModel.find();
      return docs.map((d) => serializeDoc<MaterialConfig>(d));
    }
    return ensureLocalStore().materials;
  },

  async listCategories(): Promise<CategoryConfig[]> {
    if (usingMongo) {
      const docs = await CategoryModel.find();
      return docs.map((d) => serializeDoc<CategoryConfig>(d));
    }
    return ensureLocalStore().categories;
  },

  // --- Settings ---
  async getSettings(): Promise<BusinessSettings> {
    if (usingMongo) {
      const doc = await BusinessSettingsModel.findOne();
      if (doc) return serializeDoc<BusinessSettings>(doc);
      const { id: _id, updatedAt: _u, ...rest } = SEED_SETTINGS;
      const created = await BusinessSettingsModel.create(rest);
      return serializeDoc<BusinessSettings>(created);
    }
    return ensureLocalStore().settings;
  },

  async updateSettings(patch: Partial<BusinessSettings>): Promise<BusinessSettings> {
    const safePatch = { ...patch };
    delete safePatch.id;
    if (usingMongo) {
      const doc = await BusinessSettingsModel.findOneAndUpdate({}, { $set: safePatch }, { new: true, upsert: true });
      return serializeDoc<BusinessSettings>(doc);
    }
    const store = ensureLocalStore();
    store.settings = {
      ...store.settings,
      ...safePatch,
      updatedAt: new Date().toISOString(),
    };
    persistLocalStore();
    return store.settings;
  },

  // --- Metal Rates ---
  async listRates(): Promise<MetalRateRecord[]> {
    if (usingMongo) {
      const docs = await MetalRateModel.find().sort({ effectiveDate: -1 });
      return docs.map((d) => serializeDoc<MetalRateRecord>(d));
    }
    return [...ensureLocalStore().rates].sort(
      (a, b) => new Date(b.effectiveDate).getTime() - new Date(a.effectiveDate).getTime()
    );
  },

  async getLatestRates(): Promise<MetalRateRecord[]> {
    const all = await this.listRates();
    const seen = new Set<string>();
    const latest: MetalRateRecord[] = [];
    for (const r of all) {
      const key = `${r.material}:${r.purity.toLowerCase()}`;
      if (!seen.has(key)) {
        seen.add(key);
        latest.push(r);
      }
    }
    return latest;
  },

  async addRate(
    input: Omit<MetalRateRecord, 'id' | 'createdAt' | 'effectiveDate' | 'source'> & { source?: 'manual' | 'api' }
  ): Promise<MetalRateRecord> {
    const now = new Date().toISOString();
    const source = input.source ?? 'manual';
    if (usingMongo) {
      const doc = await MetalRateModel.create({
        ...input,
        source,
        effectiveDate: new Date(now),
      });
      return serializeDoc<MetalRateRecord>(doc);
    }
    const store = ensureLocalStore();
    const rec: MetalRateRecord = {
      ...input,
      id: makeId('rate'),
      source,
      effectiveDate: now,
      createdAt: now,
    };
    store.rates.unshift(rec);
    persistLocalStore();
    return rec;
  },

  // --- Jewellery ---
  async listJewellery(): Promise<JewelleryItem[]> {
    if (usingMongo) {
      const docs = await JewelleryModel.find().sort({ createdAt: -1 });
      return docs.map((d) => serializeDoc<JewelleryItem>(d));
    }
    return [...ensureLocalStore().jewellery].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  },

  async findJewelleryById(id: string): Promise<JewelleryItem | undefined> {
    if (usingMongo) {
      if (!mongoose.isValidObjectId(id)) return undefined;
      const doc = await JewelleryModel.findById(id);
      return doc ? serializeDoc<JewelleryItem>(doc) : undefined;
    }
    return ensureLocalStore().jewellery.find((j) => j.id === id);
  },

  async findJewelleryByDesignId(designId: string): Promise<JewelleryItem | undefined> {
    const norm = designId.trim().toUpperCase();
    if (usingMongo) {
      const doc = await JewelleryModel.findOne({ designId: norm });
      return doc ? serializeDoc<JewelleryItem>(doc) : undefined;
    }
    return ensureLocalStore().jewellery.find((j) => j.designId.toUpperCase() === norm);
  },

  async createJewellery(
    input: Omit<JewelleryItem, 'id' | 'createdAt' | 'updatedAt' | 'isArchived'>,
    performedBy: string
  ): Promise<JewelleryItem> {
    const normalizedDesignId = input.designId.trim().toUpperCase();
    const computedAvailable = input.quantity > 0 ? (input.isAvailable ?? true) : false;

    if (usingMongo) {
      const doc = await JewelleryModel.create({
        ...input,
        designId: normalizedDesignId,
        isAvailable: computedAvailable,
        isArchived: false,
      });
      const item = serializeDoc<JewelleryItem>(doc);
      await this.addHistory({
        jewelleryId: item.id,
        designId: item.designId,
        jewelleryName: item.name,
        action: 'created',
        newQuantity: item.quantity,
        note: 'Added new design to catalogue',
        performedBy,
      });
      return item;
    }

    const store = ensureLocalStore();
    if (store.jewellery.some((j) => j.designId.toUpperCase() === normalizedDesignId)) {
      const err: any = new Error(`Design ID ${normalizedDesignId} already exists.`);
      err.status = 409;
      throw err;
    }
    const now = new Date().toISOString();
    const item: JewelleryItem = {
      ...input,
      id: makeId('jwl'),
      designId: normalizedDesignId,
      isAvailable: computedAvailable,
      isArchived: false,
      createdAt: now,
      updatedAt: now,
    };
    store.jewellery.unshift(item);
    persistLocalStore();
    await this.addHistory({
      jewelleryId: item.id,
      designId: item.designId,
      jewelleryName: item.name,
      action: 'created',
      newQuantity: item.quantity,
      note: 'Added new design to catalogue',
      performedBy,
    });
    return item;
  },

  async updateJewellery(
    id: string,
    patch: Partial<JewelleryItem>,
    performedBy: string,
    historyNote?: string,
    historyAction: InventoryHistoryRecord['action'] = 'updated'
  ): Promise<JewelleryItem | undefined> {
    const existing = await this.findJewelleryById(id);
    if (!existing) return undefined;

    const nextQuantity = patch.quantity !== undefined ? patch.quantity : existing.quantity;
    const nextAvailable =
      nextQuantity <= 0
        ? false
        : patch.isAvailable !== undefined
          ? patch.isAvailable
          : existing.isAvailable;

    const updateFields: Partial<JewelleryItem> = {
      ...patch,
      quantity: nextQuantity,
      isAvailable: nextAvailable,
    };
    delete updateFields.id;
    delete updateFields.designId;

    if (usingMongo) {
      const doc = await JewelleryModel.findByIdAndUpdate(id, { $set: updateFields }, { new: true });
      if (!doc) return undefined;
      const updated = serializeDoc<JewelleryItem>(doc);
      await this.addHistory({
        jewelleryId: updated.id,
        designId: updated.designId,
        jewelleryName: updated.name,
        action: historyAction,
        previousQuantity: existing.quantity,
        newQuantity: updated.quantity,
        note: historyNote ?? 'Updated jewellery record',
        performedBy,
      });
      return updated;
    }

    const store = ensureLocalStore();
    const idx = store.jewellery.findIndex((j) => j.id === id);
    if (idx === -1) return undefined;
    const updated: JewelleryItem = {
      ...store.jewellery[idx],
      ...updateFields,
      updatedAt: new Date().toISOString(),
    };
    store.jewellery[idx] = updated;
    persistLocalStore();
    await this.addHistory({
      jewelleryId: updated.id,
      designId: updated.designId,
      jewelleryName: updated.name,
      action: historyAction,
      previousQuantity: existing.quantity,
      newQuantity: updated.quantity,
      note: historyNote ?? 'Updated jewellery record',
      performedBy,
    });
    return updated;
  },

  async deleteJewellery(id: string, performedBy: string): Promise<{ deleted: boolean; archivedInstead?: boolean }> {
    const existing = await this.findJewelleryById(id);
    if (!existing) return { deleted: false };

    const hasQuotes = usingMongo
      ? (await PriceQuoteModel.countDocuments({ jewelleryId: id })) > 0
      : ensureLocalStore().quotes.some((q) => q.jewelleryId === id);

    const hasInvoices = ensureLocalStore().invoices.some((inv) =>
      inv.items.some((line) => line.jewelleryId === id)
    );

    if (hasQuotes || hasInvoices) {
      await this.updateJewellery(
        id,
        { isArchived: true, isAvailable: false },
        performedBy,
        'Archived instead of hard delete to preserve historical quote/invoice records',
        'archived'
      );
      return { deleted: false, archivedInstead: true };
    }

    if (usingMongo) {
      await JewelleryModel.findByIdAndDelete(id);
    } else {
      const store = ensureLocalStore();
      store.jewellery = store.jewellery.filter((j) => j.id !== id);
      persistLocalStore();
    }

    await this.addHistory({
      jewelleryId: existing.id,
      designId: existing.designId,
      jewelleryName: existing.name,
      action: 'deleted',
      previousQuantity: existing.quantity,
      newQuantity: 0,
      note: 'Design permanently removed from inventory',
      performedBy,
    });
    return { deleted: true };
  },

  // --- Quotes ---
  async saveQuote(quote: Omit<PriceQuoteRecord, 'id' | 'createdAt'>): Promise<PriceQuoteRecord> {
    if (usingMongo) {
      const doc = await PriceQuoteModel.create(quote);
      return serializeDoc<PriceQuoteRecord>(doc);
    }
    const store = ensureLocalStore();
    const record: PriceQuoteRecord = {
      ...quote,
      id: makeId('qt'),
      createdAt: new Date().toISOString(),
    };
    store.quotes.unshift(record);
    persistLocalStore();
    return record;
  },

  async listQuotes(limit = 50): Promise<PriceQuoteRecord[]> {
    if (usingMongo) {
      const docs = await PriceQuoteModel.find().sort({ createdAt: -1 }).limit(limit);
      return docs.map((d) => serializeDoc<PriceQuoteRecord>(d));
    }
    return ensureLocalStore().quotes.slice(0, limit);
  },

  // --- Inventory History ---
  async addHistory(input: Omit<InventoryHistoryRecord, 'id' | 'timestamp'>): Promise<InventoryHistoryRecord> {
    const now = new Date().toISOString();
    if (usingMongo) {
      const doc = await InventoryHistoryModel.create({ ...input, timestamp: new Date(now) });
      return serializeDoc<InventoryHistoryRecord>(doc);
    }
    const store = ensureLocalStore();
    const rec: InventoryHistoryRecord = {
      ...input,
      id: makeId('hist'),
      timestamp: now,
    };
    store.history.unshift(rec);
    persistLocalStore();
    return rec;
  },

  async listHistory(jewelleryId?: string, limit = 100): Promise<InventoryHistoryRecord[]> {
    if (usingMongo) {
      const filter = jewelleryId ? { jewelleryId } : {};
      const docs = await InventoryHistoryModel.find(filter).sort({ timestamp: -1 }).limit(limit);
      return docs.map((d) => serializeDoc<InventoryHistoryRecord>(d));
    }
    const items = ensureLocalStore().history;
    const filtered = jewelleryId ? items.filter((h) => h.jewelleryId === jewelleryId) : items;
    return filtered.slice(0, limit);
  },

  // --- Invoices / Billing ---
  async listInvoices(): Promise<InvoiceRecord[]> {
    return [...ensureLocalStore().invoices].sort(
      (a, b) => new Date(b.invoiceDate).getTime() - new Date(a.invoiceDate).getTime()
    );
  },

  async findInvoiceById(id: string): Promise<InvoiceRecord | undefined> {
    return ensureLocalStore().invoices.find((i) => i.id === id);
  },

  async createInvoice(input: Omit<InvoiceRecord, 'id' | 'createdAt'>): Promise<InvoiceRecord> {
    const store = ensureLocalStore();
    const record: InvoiceRecord = {
      ...input,
      id: makeId('inv'),
      createdAt: new Date().toISOString(),
    };
    store.invoices.unshift(record);
    persistLocalStore();
    return record;
  },

  async updateInvoice(id: string, patch: Partial<InvoiceRecord>): Promise<InvoiceRecord | undefined> {
    const store = ensureLocalStore();
    const idx = store.invoices.findIndex((i) => i.id === id);
    if (idx === -1) return undefined;
    const updated: InvoiceRecord = { ...store.invoices[idx], ...patch, id };
    store.invoices[idx] = updated;
    persistLocalStore();
    return updated;
  },

  // --- Purchases ---
  async listPurchases(): Promise<PurchaseRecord[]> {
    return [...ensureLocalStore().purchases].sort(
      (a, b) => new Date(b.purchaseDate).getTime() - new Date(a.purchaseDate).getTime()
    );
  },

  async findPurchaseById(id: string): Promise<PurchaseRecord | undefined> {
    return ensureLocalStore().purchases.find((p) => p.id === id);
  },

  async createPurchase(input: Omit<PurchaseRecord, 'id' | 'createdAt'>): Promise<PurchaseRecord> {
    const store = ensureLocalStore();
    const record: PurchaseRecord = {
      ...input,
      id: makeId('pur'),
      createdAt: new Date().toISOString(),
    };
    store.purchases.unshift(record);
    persistLocalStore();
    return record;
  },

  async updatePurchase(id: string, patch: Partial<PurchaseRecord>): Promise<PurchaseRecord | undefined> {
    const store = ensureLocalStore();
    const idx = store.purchases.findIndex((p) => p.id === id);
    if (idx === -1) return undefined;
    const updated: PurchaseRecord = { ...store.purchases[idx], ...patch, id };
    store.purchases[idx] = updated;
    persistLocalStore();
    return updated;
  },

  // --- Payments ---
  async listPayments(): Promise<PaymentRecord[]> {
    return [...ensureLocalStore().payments].sort(
      (a, b) => new Date(b.paymentDate).getTime() - new Date(a.paymentDate).getTime()
    );
  },

  async createPayment(input: Omit<PaymentRecord, 'id' | 'createdAt'>): Promise<PaymentRecord> {
    const store = ensureLocalStore();
    const record: PaymentRecord = {
      ...input,
      id: makeId('pay'),
      createdAt: new Date().toISOString(),
    };
    store.payments.unshift(record);
    persistLocalStore();
    return record;
  },

  // --- Expenses & Other Income ---
  async listExpenses(): Promise<ExpenseRecord[]> {
    return [...ensureLocalStore().expenses].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    );
  },

  async createExpense(input: Omit<ExpenseRecord, 'id' | 'createdAt'>): Promise<ExpenseRecord> {
    const store = ensureLocalStore();
    const record: ExpenseRecord = {
      ...input,
      id: makeId('exp'),
      createdAt: new Date().toISOString(),
    };
    store.expenses.unshift(record);
    persistLocalStore();
    return record;
  },

  // --- Chart of Accounts ---
  async listAccounts(): Promise<AccountRecord[]> {
    return [...ensureLocalStore().accounts].sort((a, b) => a.code.localeCompare(b.code));
  },

  async createAccount(input: Omit<AccountRecord, 'id' | 'isSystem'>): Promise<AccountRecord> {
    const store = ensureLocalStore();
    if (store.accounts.some((a) => a.code === input.code.trim())) {
      const err: any = new Error(`Account code ${input.code} already exists.`);
      err.status = 409;
      throw err;
    }
    const record: AccountRecord = {
      ...input,
      code: input.code.trim(),
      id: makeId('acc'),
      isSystem: false,
    };
    store.accounts.push(record);
    persistLocalStore();
    return record;
  },

  // --- Journal Entries ---
  async listJournalEntries(): Promise<JournalEntryRecord[]> {
    return [...ensureLocalStore().journalEntries].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    );
  },

  async createJournalEntry(input: Omit<JournalEntryRecord, 'id' | 'createdAt'>): Promise<JournalEntryRecord> {
    const store = ensureLocalStore();
    const record: JournalEntryRecord = {
      ...input,
      id: makeId('je'),
      createdAt: new Date().toISOString(),
    };
    store.journalEntries.unshift(record);
    persistLocalStore();
    return record;
  },

  // --- GST Records ---
  async listGstRecords(): Promise<GstRecord[]> {
    return [...ensureLocalStore().gstRecords].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    );
  },

  async createGstRecord(input: Omit<GstRecord, 'id'>): Promise<GstRecord> {
    const store = ensureLocalStore();
    const record: GstRecord = {
      ...input,
      id: makeId('gst'),
    };
    store.gstRecords.unshift(record);
    persistLocalStore();
    return record;
  },

  // --- Audit Logs ---
  async listAuditLogs(limit = 200): Promise<AuditLogRecord[]> {
    return ensureLocalStore().auditLogs.slice(0, limit);
  },

  async addAuditLog(input: Omit<AuditLogRecord, 'id' | 'timestamp'>): Promise<AuditLogRecord> {
    const store = ensureLocalStore();
    const record: AuditLogRecord = {
      ...input,
      id: makeId('aud'),
      timestamp: new Date().toISOString(),
    };
    store.auditLogs.unshift(record);
    if (store.auditLogs.length > 1000) {
      store.auditLogs = store.auditLogs.slice(0, 1000);
    }
    persistLocalStore();
    return record;
  },
};
