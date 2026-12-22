import { 
  Fragrance, 
  Bottle, 
  MlSize, 
  BusinessSettings, 
  Customer, 
  Invoice,
  InventoryMovement,
  Expense
} from '../types/pos';
import { salesApi } from '../api/sales';
import { 
  INITIAL_FRAGRANCES, 
  INITIAL_BOTTLES, 
  DEFAULT_BUSINESS_SETTINGS, 
  DEFAULT_ML_SIZES 
} from '../data/initialData';

const STORAGE_KEYS = {
  FRAGRANCES: 'zyrog_cache_fragrances',
  BOTTLES: 'zyrog_cache_bottles',
  ML_SIZES: 'zyrog_cache_ml_sizes',
  SETTINGS: 'zyrog_cache_settings',
  CUSTOMERS: 'zyrog_cache_customers',
  INVOICES: 'zyrog_cache_invoices',
  MOVEMENTS: 'zyrog_cache_movements',
  EXPENSES: 'zyrog_cache_expenses',
  SALES_QUEUE: 'zyrog_offline_sales_queue',
  LAST_SYNC: 'zyrog_last_sync_timestamp',
};

export interface QueuedSale {
  id: string;
  tempInvoiceNumber: string;
  createdAt: string;
  payload: any;
  retryCount: number;
}

export const offlineManager = {
  // --- CACHE SAVERS ---
  saveFragrances(fragrances: Fragrance[]) {
    try {
      localStorage.setItem(STORAGE_KEYS.FRAGRANCES, JSON.stringify(fragrances));
    } catch {}
  },

  saveBottles(bottles: Bottle[]) {
    try {
      localStorage.setItem(STORAGE_KEYS.BOTTLES, JSON.stringify(bottles));
    } catch {}
  },

  saveSettings(settings: BusinessSettings, mlSizes: MlSize[]) {
    try {
      localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
      localStorage.setItem(STORAGE_KEYS.ML_SIZES, JSON.stringify(mlSizes));
    } catch {}
  },

  saveCustomers(customers: Customer[]) {
    try {
      localStorage.setItem(STORAGE_KEYS.CUSTOMERS, JSON.stringify(customers));
    } catch {}
  },

  saveInvoices(invoices: Invoice[]) {
    try {
      localStorage.setItem(STORAGE_KEYS.INVOICES, JSON.stringify(invoices));
    } catch {}
  },

  saveMovements(movements: InventoryMovement[]) {
    try {
      localStorage.setItem(STORAGE_KEYS.MOVEMENTS, JSON.stringify(movements));
    } catch {}
  },

  saveExpenses(expenses: Expense[]) {
    try {
      localStorage.setItem(STORAGE_KEYS.EXPENSES, JSON.stringify(expenses));
    } catch {}
  },

  // --- CACHE GETTERS (with built-in offline seed fallback) ---
  getCachedFragrances(): Fragrance[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.FRAGRANCES);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return INITIAL_FRAGRANCES;
  },

  getCachedBottles(): Bottle[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.BOTTLES);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return INITIAL_BOTTLES;
  },

  getCachedSettings(): { settings: BusinessSettings; mlSizes: MlSize[] } {
    try {
      const s = localStorage.getItem(STORAGE_KEYS.SETTINGS);
      const m = localStorage.getItem(STORAGE_KEYS.ML_SIZES);
      return {
        settings: s ? JSON.parse(s) : DEFAULT_BUSINESS_SETTINGS,
        mlSizes: m ? JSON.parse(m) : DEFAULT_ML_SIZES,
      };
    } catch {
      return { settings: DEFAULT_BUSINESS_SETTINGS, mlSizes: DEFAULT_ML_SIZES };
    }
  },

  getCachedCustomers(): Customer[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.CUSTOMERS);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  },

  getCachedInvoices(): Invoice[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.INVOICES);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  },

  getCachedMovements(): InventoryMovement[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.MOVEMENTS);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  },

  getCachedExpenses(): Expense[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.EXPENSES);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  },

  // --- OFFLINE SALES QUEUE ---
  getQueuedSales(): QueuedSale[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.SALES_QUEUE);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  },

  queueSale(salePayload: any): QueuedSale {
    const queue = this.getQueuedSales();
    const tempNumber = `OFF-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;
    const queuedItem: QueuedSale = {
      id: `offline-sale-${Date.now()}`,
      tempInvoiceNumber: tempNumber,
      createdAt: new Date().toISOString(),
      payload: salePayload,
      retryCount: 0,
    };

    queue.push(queuedItem);
    try {
      localStorage.setItem(STORAGE_KEYS.SALES_QUEUE, JSON.stringify(queue));
    } catch {}

    // Optimistically deduct local stock in cached data
    this.deductOfflineStock(salePayload.items);

    return queuedItem;
  },

  deductOfflineStock(items: any[]) {
    try {
      const fragrances = this.getCachedFragrances() || [];
      const bottles = this.getCachedBottles() || [];

      for (const it of items) {
        if (it.fragranceId) {
          const f = fragrances.find((x) => x.id === it.fragranceId);
          if (f) {
            f.stockMl = Math.max(0, f.stockMl - (Number(it.mlSize) || 0) * (Number(it.quantity) || 1));
          }
        }
        if (it.withBottle && it.bottleId) {
          const b = bottles.find((x) => x.id === it.bottleId);
          if (b) {
            b.stockPieces = Math.max(0, b.stockPieces - (Number(it.quantity) || 1));
          }
        }
      }

      this.saveFragrances(fragrances);
      this.saveBottles(bottles);
    } catch {}
  },

  removeQueuedSale(id: string) {
    const queue = this.getQueuedSales().filter((q) => q.id !== id);
    try {
      localStorage.setItem(STORAGE_KEYS.SALES_QUEUE, JSON.stringify(queue));
    } catch {}
  },

  // Flush all queued sales to the server/Firestore
  async syncQueuedSales(onProgress?: (syncedCount: number, remaining: number) => void): Promise<{ success: number; failed: number }> {
    const queue = this.getQueuedSales();
    if (queue.length === 0) return { success: 0, failed: 0 };

    let success = 0;
    let failed = 0;

    for (const item of [...queue]) {
      try {
        await salesApi.createSale(item.payload);
        this.removeQueuedSale(item.id);
        success++;
      } catch (err) {
        item.retryCount += 1;
        failed++;
      }
      if (onProgress) {
        onProgress(success, queue.length - success);
      }
    }

    try {
      localStorage.setItem(STORAGE_KEYS.LAST_SYNC, new Date().toISOString());
    } catch {}

    return { success, failed };
  },
};
