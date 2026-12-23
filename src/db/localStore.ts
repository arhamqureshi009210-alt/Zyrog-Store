import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  DEFAULT_BUSINESS_SETTINGS,
  DEFAULT_LIQUID_STOCK,
  DEFAULT_ML_MIX_FORMULAS,
  DEFAULT_ML_SIZES,
  INITIAL_BOTTLES,
} from '../data/initialData';
import {
  DEFAULT_WEBSITE_CONFIG,
  OFFICIAL_ZYROG_PRODUCTS,
  OFFICIAL_FRAGRANCE_STOCK_SEEDS,
  OFFICIAL_ML_18_SEED,
} from '../data/officialCatalog';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
let activeDbFile = path.resolve(__dirname, 'database.json');

export interface DatabaseSchema {
  settings: Record<string, any>;
  mlSizes: any[];
  fragrances: any[];
  bottles: any[];
  customers: any[];
  sales: any[];
  saleItems: any[];
  inventoryTransactions: any[];
  expenses: any[];
  purchases: any[];
  users: any[];
  auditLogs: any[];
  suppliers: any[];
  onlineOrders: any[];
  storefrontProducts: any[];
  saleClaims: any[];
  backups: any[];
  rateLimits: any[];
  discountCodes: any[];
  reviews: any[];
  restockAlerts: any[];
  stockAlertAcks: any[];
}

function getInitialDatabase(): DatabaseSchema {
  const initialUsers = [
    {
      id: 'usr-owner-1',
      fullName: 'Arham Qureshi',
      email: 'arhamqureshi009210@gmail.com',
      username: 'arhamqureshi',
      passwordHash: '$2b$12$jeD6Z4R/IZoTq3NsYWSTQ.NzthyS9DgYUoZVFIkCM1kRr0K6SzzDq',
      role: 'ADMIN',
      isActive: true,
      mustChangePassword: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ];

  const now = new Date().toISOString();

  return {
    settings: {
      business_settings: {
        key: 'business_settings',
        value: JSON.stringify(DEFAULT_BUSINESS_SETTINGS),
        updatedAt: now,
      },
      website_config: {
        key: 'website_config',
        value: JSON.stringify(DEFAULT_WEBSITE_CONFIG),
        updatedAt: now,
      },
      liquid_stock: {
        key: 'liquid_stock',
        value: JSON.stringify({ ...DEFAULT_LIQUID_STOCK, updatedAt: now }),
        updatedAt: now,
      },
      ml_mix_formulas: {
        key: 'ml_mix_formulas',
        value: JSON.stringify(DEFAULT_ML_MIX_FORMULAS),
        updatedAt: now,
      },
      official_storefront_seeded: {
        key: 'official_storefront_seeded',
        value: 'true',
        updatedAt: now,
      },
    },
    mlSizes: [
      { ...OFFICIAL_ML_18_SEED, createdAt: now, updatedAt: now },
      ...DEFAULT_ML_SIZES.map((s) => ({
        ...s,
        createdAt: now,
        updatedAt: now,
      })),
    ],
    fragrances: OFFICIAL_FRAGRANCE_STOCK_SEEDS.map((f) => ({
      ...f,
      createdAt: now,
      updatedAt: now,
    })),
    bottles: INITIAL_BOTTLES.map((b) => ({
      id: b.id,
      name: b.name,
      sizeMl: b.sizeMl,
      cost: b.cost,
      price: b.price,
      stockPieces: b.stockPieces,
      minStockAlertPieces: b.minStockAlertPieces,
      isActive: b.isActive,
      description: b.description || null,
      sku: b.sku || null,
      createdAt: now,
      updatedAt: now,
    })),
    customers: [],
    sales: [],
    saleItems: [],
    inventoryTransactions: [],
    expenses: [],
    purchases: [],
    users: initialUsers,
    auditLogs: [],
    suppliers: [],
    onlineOrders: [],
    storefrontProducts: OFFICIAL_ZYROG_PRODUCTS.map((p) => ({
      ...p,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    })),
    saleClaims: [],
    backups: [],
    rateLimits: [],
    discountCodes: [],
    reviews: [],
    restockAlerts: [],
    stockAlertAcks: [],
  };
}

class LocalDatabase {
  private data: DatabaseSchema;

  constructor() {
    this.data = this.load();
  }

  private resolveReadablePath(): string {
    const tmpFallback = path.join(os.tmpdir(), 'zyrog-database.json');
    if (fs.existsSync(activeDbFile)) return activeDbFile;
    if (fs.existsSync(tmpFallback)) {
      activeDbFile = tmpFallback;
      return tmpFallback;
    }
    return activeDbFile;
  }

  private load(): DatabaseSchema {
    try {
      const targetFile = this.resolveReadablePath();
      if (fs.existsSync(targetFile)) {
        const raw = fs.readFileSync(targetFile, 'utf-8');
        const parsed = JSON.parse(raw);
        // Ensure all keys exist
        const initial = getInitialDatabase();
        return {
          settings: { ...initial.settings, ...(parsed.settings || {}) },
          mlSizes: parsed.mlSizes || initial.mlSizes,
          fragrances: parsed.fragrances || initial.fragrances,
          bottles: parsed.bottles || initial.bottles,
          customers: parsed.customers || initial.customers,
          sales: parsed.sales || initial.sales,
          saleItems: parsed.saleItems || initial.saleItems,
          inventoryTransactions: parsed.inventoryTransactions || initial.inventoryTransactions,
          expenses: parsed.expenses || initial.expenses,
          purchases: parsed.purchases || initial.purchases,
          users: parsed.users?.length ? parsed.users : initial.users,
          auditLogs: parsed.auditLogs || initial.auditLogs,
          suppliers: parsed.suppliers || [],
          onlineOrders: parsed.onlineOrders || [],
          storefrontProducts: parsed.storefrontProducts !== undefined ? parsed.storefrontProducts : initial.storefrontProducts,
          saleClaims: parsed.saleClaims || [],
          backups: parsed.backups || [],
          rateLimits: parsed.rateLimits || [],
          discountCodes: parsed.discountCodes || [],
          reviews: parsed.reviews || [],
          restockAlerts: parsed.restockAlerts || [],
          stockAlertAcks: parsed.stockAlertAcks || [],
        };
      }
    } catch (e) {
      console.warn('[LocalDatabase]: Could not parse existing database.json, initializing fresh store.', e);
    }

    const fresh = getInitialDatabase();
    this.persistSync(fresh);
    return fresh;
  }

  private persistSync(dataToSave: DatabaseSchema) {
    const serialized = JSON.stringify(dataToSave, null, 2);
    const writeTarget = (target: string) => {
      fs.mkdirSync(path.dirname(target), { recursive: true });
      const tmpTarget = `${target}.tmp`;
      fs.writeFileSync(tmpTarget, serialized, 'utf-8');
      fs.renameSync(tmpTarget, target);
    };

    try {
      writeTarget(activeDbFile);
    } catch (e: any) {
      if (e?.code === 'EROFS' || e?.code === 'EACCES') {
        activeDbFile = path.join(os.tmpdir(), 'zyrog-database.json');
        try {
          writeTarget(activeDbFile);
          return;
        } catch {}
      }
      console.error('[LocalDatabase]: Error writing database.json', e);
    }
  }

  public save() {
    this.persistSync(this.data);
  }

  public getData(): DatabaseSchema {
    return this.data;
  }

  public replaceData(newData: DatabaseSchema) {
    this.data = {
      settings: newData.settings || {},
      mlSizes: Array.isArray(newData.mlSizes) ? newData.mlSizes : [],
      fragrances: Array.isArray(newData.fragrances) ? newData.fragrances : [],
      bottles: Array.isArray(newData.bottles) ? newData.bottles : [],
      customers: Array.isArray(newData.customers) ? newData.customers : [],
      sales: Array.isArray(newData.sales) ? newData.sales : [],
      saleItems: Array.isArray(newData.saleItems) ? newData.saleItems : [],
      inventoryTransactions: Array.isArray(newData.inventoryTransactions) ? newData.inventoryTransactions : [],
      expenses: Array.isArray(newData.expenses) ? newData.expenses : [],
      purchases: Array.isArray(newData.purchases) ? newData.purchases : [],
      users: Array.isArray(newData.users) ? newData.users : [],
      auditLogs: Array.isArray(newData.auditLogs) ? newData.auditLogs : [],
      suppliers: Array.isArray(newData.suppliers) ? newData.suppliers : [],
      onlineOrders: Array.isArray(newData.onlineOrders) ? newData.onlineOrders : [],
      storefrontProducts: Array.isArray(newData.storefrontProducts) ? newData.storefrontProducts : [],
      saleClaims: Array.isArray(newData.saleClaims) ? newData.saleClaims : [],
      backups: Array.isArray(newData.backups) ? newData.backups : [],
      rateLimits: Array.isArray(newData.rateLimits) ? newData.rateLimits : [],
      discountCodes: Array.isArray(newData.discountCodes) ? newData.discountCodes : [],
      reviews: Array.isArray(newData.reviews) ? newData.reviews : [],
      restockAlerts: Array.isArray(newData.restockAlerts) ? newData.restockAlerts : [],
      stockAlertAcks: Array.isArray(newData.stockAlertAcks) ? newData.stockAlertAcks : [],
    };
    this.persistSync(this.data);
  }
}

export const localDb = new LocalDatabase();

// Helper to filter objects matching where clauses
function matchesWhere(item: any, where?: Record<string, any>): boolean {
  if (!where || Object.keys(where).length === 0) return true;

  for (const [key, filter] of Object.entries(where)) {
    if (filter === undefined) continue;

    if (key === 'OR' && Array.isArray(filter)) {
      const orMatched = filter.some((condition) => matchesWhere(item, condition));
      if (!orMatched) return false;
      continue;
    }

    if (key === 'AND' && Array.isArray(filter)) {
      const andMatched = filter.every((condition) => matchesWhere(item, condition));
      if (!andMatched) return false;
      continue;
    }

    const val = item[key];

    if (filter !== null && typeof filter === 'object' && !(filter instanceof Date)) {
      if ('equals' in filter) {
        if (filter.mode === 'insensitive') {
          if (String(val || '').toLowerCase() !== String(filter.equals || '').toLowerCase()) return false;
        } else if (val !== filter.equals) {
          return false;
        }
      }
      if ('not' in filter && val === filter.not) return false;
      if ('contains' in filter) {
        const needle = String(filter.contains).toLowerCase();
        const haystack = String(val || '').toLowerCase();
        if (!haystack.includes(needle)) return false;
      }
      if ('gte' in filter) {
        const itemVal = val instanceof Date ? val.getTime() : new Date(val).getTime();
        const compareVal = filter.gte instanceof Date ? filter.gte.getTime() : new Date(filter.gte).getTime();
        if (itemVal < compareVal) return false;
      }
      if ('lte' in filter) {
        const itemVal = val instanceof Date ? val.getTime() : new Date(val).getTime();
        const compareVal = filter.lte instanceof Date ? filter.lte.getTime() : new Date(filter.lte).getTime();
        if (itemVal > compareVal) return false;
      }
      if ('gt' in filter) {
        const itemVal = val instanceof Date ? val.getTime() : new Date(val).getTime();
        const compareVal = filter.gt instanceof Date ? filter.gt.getTime() : new Date(filter.gt).getTime();
        if (itemVal <= compareVal) return false;
      }
      if ('lt' in filter) {
        const itemVal = val instanceof Date ? val.getTime() : new Date(val).getTime();
        const compareVal = filter.lt instanceof Date ? filter.lt.getTime() : new Date(filter.lt).getTime();
        if (itemVal >= compareVal) return false;
      }
      if ('in' in filter && Array.isArray(filter.in)) {
        if (!filter.in.includes(val)) return false;
      }
      continue;
    }

    if (val !== filter) {
      return false;
    }
  }

  return true;
}

function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 7)}`;
}

export function createModelRepository<T extends { id?: string }>(
  tableName: keyof DatabaseSchema,
  idPrefix: string
) {
  return {
    async findMany(args: {
      where?: Record<string, any>;
      orderBy?: Record<string, 'asc' | 'desc'> | Record<string, 'asc' | 'desc'>[];
      take?: number;
      skip?: number;
      include?: Record<string, boolean>;
      select?: Record<string, boolean>;
    } = {}): Promise<T[]> {
      const data = localDb.getData();
      let list = (data[tableName] as any[]) || [];

      // Filter
      if (args.where) {
        list = list.filter((item) => matchesWhere(item, args.where));
      }

      // Sort
      if (args.orderBy) {
        const orderRules = Array.isArray(args.orderBy) ? args.orderBy : [args.orderBy];
        list = [...list].sort((a, b) => {
          for (const rule of orderRules) {
            const [sortKey, sortDir] = Object.entries(rule)[0] || [];
            if (!sortKey) continue;
            const aVal = a[sortKey];
            const bVal = b[sortKey];
            if (aVal < bVal) return sortDir === 'asc' ? -1 : 1;
            if (aVal > bVal) return sortDir === 'asc' ? 1 : -1;
          }
          return 0;
        });
      }

      // Skip & Take
      if (args.skip) {
        list = list.slice(args.skip);
      }
      if (args.take && args.take > 0) {
        list = list.slice(0, args.take);
      }

      // Includes & Selects
      return list.map((item) => enrichItem(item, tableName, args.include, args.select));
    },

    async findFirst(args: {
      where?: Record<string, any>;
      orderBy?: Record<string, 'asc' | 'desc'>;
      include?: Record<string, boolean>;
      select?: Record<string, boolean>;
    } = {}): Promise<T | null> {
      const results = await this.findMany({ ...args, take: 1 });
      return results[0] || null;
    },

    async findUnique(args: {
      where: Record<string, any>;
      include?: Record<string, boolean>;
      select?: Record<string, boolean>;
    }): Promise<T | null> {
      return this.findFirst(args);
    },

    async create(args: {
      data: any;
      include?: Record<string, boolean>;
      select?: Record<string, boolean>;
    }): Promise<T> {
      const data = localDb.getData();
      const list = data[tableName] as any[];

      const now = new Date().toISOString();
      const newItem: any = {
        id: args.data.id || generateId(idPrefix),
        ...args.data,
        createdAt: args.data.createdAt || now,
        updatedAt: now,
      };

      // Handle nested creates (e.g. sale.items)
      if (tableName === 'sales' && args.data.items?.create) {
        const rawItems = Array.isArray(args.data.items.create)
          ? args.data.items.create
          : [args.data.items.create];
        const createdSaleItems = rawItems.map((si: any) => ({
          id: si.id || generateId('item'),
          saleId: newItem.id,
          ...si,
          createdAt: now,
        }));
        data.saleItems.push(...createdSaleItems);
        delete newItem.items;
      }

      list.push(newItem);
      localDb.save();

      return enrichItem(newItem, tableName, args.include, args.select);
    },

    async update(args: {
      where: Record<string, any>;
      data: any;
      include?: Record<string, boolean>;
      select?: Record<string, boolean>;
    }): Promise<T> {
      const data = localDb.getData();
      const list = data[tableName] as any[];
      const index = list.findIndex((item) => matchesWhere(item, args.where));

      if (index === -1) {
        throw new Error(`Record to update not found in ${String(tableName)}.`);
      }

      const existing = list[index];
      const appliedData = { ...args.data };
      for (const [key, val] of Object.entries(appliedData)) {
        if (val !== null && typeof val === 'object' && !Array.isArray(val) && !(val instanceof Date)) {
          if ('increment' in val && typeof (val as any).increment === 'number') {
            appliedData[key] = (Number(existing[key]) || 0) + (val as any).increment;
          } else if ('decrement' in val && typeof (val as any).decrement === 'number') {
            appliedData[key] = (Number(existing[key]) || 0) - (val as any).decrement;
          } else if ('set' in val) {
            appliedData[key] = (val as any).set;
          }
        }
      }
      const updated = {
        ...existing,
        ...appliedData,
        updatedAt: new Date().toISOString(),
      };

      list[index] = updated;
      localDb.save();

      return enrichItem(updated, tableName, args.include, args.select);
    },

    async delete(args: { where: Record<string, any> }): Promise<T> {
      const data = localDb.getData();
      const list = data[tableName] as any[];
      const index = list.findIndex((item) => matchesWhere(item, args.where));

      if (index === -1) {
        throw new Error(`Record to delete not found in ${String(tableName)}.`);
      }

      const [deleted] = list.splice(index, 1);
      localDb.save();
      return deleted;
    },

    async upsert(args: {
      where: Record<string, any>;
      update: any;
      create: any;
      include?: Record<string, boolean>;
      select?: Record<string, boolean>;
    }): Promise<T> {
      const existing = await this.findFirst({ where: args.where });
      if (existing) {
        return this.update({ where: args.where, data: args.update, include: args.include, select: args.select });
      } else {
        return this.create({ data: args.create, include: args.include, select: args.select });
      }
    },

    async count(args: { where?: Record<string, any> } = {}): Promise<number> {
      const data = localDb.getData();
      const list = (data[tableName] as any[]) || [];
      if (!args.where) return list.length;
      return list.filter((item) => matchesWhere(item, args.where)).length;
    },
  };
}

function enrichItem(
  item: any,
  tableName: keyof DatabaseSchema,
  include?: Record<string, boolean>,
  select?: Record<string, boolean>
) {
  if (!item) return null;
  const clone = { ...item };

  if (include) {
    const data = localDb.getData();
    if (tableName === 'sales' && include.items) {
      clone.items = data.saleItems.filter((si) => si.saleId === clone.id);
    }
    if (tableName === 'sales' && include.customer && clone.customerId) {
      clone.customer = data.customers.find((c) => c.id === clone.customerId) || null;
    }
    if (tableName === 'inventoryTransactions' && include.fragrance && clone.itemType === 'FRAGRANCE') {
      clone.fragrance = data.fragrances.find((f) => f.id === clone.itemId) || null;
    }
    if (tableName === 'inventoryTransactions' && include.bottle && clone.itemType === 'BOTTLE') {
      clone.bottle = data.bottles.find((b) => b.id === clone.itemId) || null;
    }
    if (tableName === 'auditLogs' && include.user && clone.userId) {
      clone.user = data.users.find((u) => u.id === clone.userId) || null;
    }
  }

  if (select) {
    const filtered: any = {};
    for (const [k, v] of Object.entries(select)) {
      if (v && k in clone) {
        filtered[k] = clone[k];
      }
    }
    return filtered;
  }

  return clone;
}

// Specialized settings repository for key-value setting
export const settingsRepository = {
  async findUnique(args: { where: { key: string } }) {
    const data = localDb.getData();
    return data.settings[args.where.key] || null;
  },

  async upsert(args: {
    where: { key: string };
    update: { value: string };
    create: { key: string; value: string };
  }) {
    const data = localDb.getData();
    const key = args.where.key;
    const existing = data.settings[key];
    const now = new Date().toISOString();
    const value = existing
      ? (args.update.value !== undefined ? args.update.value : existing.value)
      : args.create.value;
    const record = {
      key,
      value,
      updatedAt: now,
    };
    data.settings[key] = record;
    localDb.save();
    return record;
  },
};
