import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { db, isFirestoreConfigured } from '../server/firebase';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DB_FILE = path.resolve(__dirname, 'database.json');

export interface MigrationSummary {
  success: boolean;
  message: string;
  collections: {
    settings: number;
    mlSizes: number;
    fragrances: number;
    bottles: number;
    customers: number;
    sales: number;
    saleItems: number;
    inventoryTransactions: number;
    expenses: number;
    purchases: number;
    users: number;
    auditLogs: number;
  };
  errors?: string[];
}

export async function runFirestoreMigration(): Promise<MigrationSummary> {
  const summary: MigrationSummary = {
    success: false,
    message: '',
    collections: {
      settings: 0,
      mlSizes: 0,
      fragrances: 0,
      bottles: 0,
      customers: 0,
      sales: 0,
      saleItems: 0,
      inventoryTransactions: 0,
      expenses: 0,
      purchases: 0,
      users: 0,
      auditLogs: 0,
    },
    errors: [],
  };

  if (!isFirestoreConfigured || !db) {
    summary.message = 'Firestore is not configured. Provide FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY.';
    return summary;
  }

  if (!fs.existsSync(DB_FILE)) {
    summary.message = `Database file not found at ${DB_FILE}`;
    return summary;
  }

  const raw = fs.readFileSync(DB_FILE, 'utf-8');
  const data = JSON.parse(raw);

  async function batchMigrate(
    collectionName: string,
    items: any[],
    idSelector: (item: any) => string
  ): Promise<number> {
    if (!items || !Array.isArray(items) || items.length === 0) return 0;
    let count = 0;
    const chunkSize = 400;

    for (let i = 0; i < items.length; i += chunkSize) {
      const chunk = items.slice(i, i + chunkSize);
      const batch = db!.batch();

      for (const item of chunk) {
        const docId = idSelector(item);
        if (!docId) continue;
        const ref = db!.collection(collectionName).doc(docId);
        batch.set(ref, item, { merge: true });
        count++;
      }

      await batch.commit();
    }
    return count;
  }

  try {
    // 1. Settings
    if (data.settings) {
      const settingsArray = Object.entries(data.settings).map(([key, val]: [string, any]) => ({
        key,
        value: typeof val === 'object' && val.value ? val.value : JSON.stringify(val),
        updatedAt: val.updatedAt || new Date().toISOString(),
      }));
      summary.collections.settings = await batchMigrate('settings', settingsArray, (s) => s.key);
    }

    // 2. ML Sizes
    if (data.mlSizes) {
      summary.collections.mlSizes = await batchMigrate('mlSizes', data.mlSizes, (s) => s.id);
    }

    // 3. Fragrances
    if (data.fragrances) {
      summary.collections.fragrances = await batchMigrate('fragrances', data.fragrances, (f) => f.id);
    }

    // 4. Bottles
    if (data.bottles) {
      summary.collections.bottles = await batchMigrate('bottles', data.bottles, (b) => b.id);
    }

    // 5. Customers
    if (data.customers) {
      // Sanitize totalOrdersCount and totalSpent if needed
      const cleanCustomers = data.customers.map((c: any) => ({
        ...c,
        totalOrdersCount: typeof c.totalOrdersCount === 'object' && c.totalOrdersCount !== null
          ? Number(c.totalOrdersCount.increment || 0)
          : Number(c.totalOrdersCount || 0),
        totalSpent: typeof c.totalSpent === 'object' && c.totalSpent !== null
          ? Number(c.totalSpent.increment || 0)
          : Number(c.totalSpent || 0),
      }));
      summary.collections.customers = await batchMigrate('customers', cleanCustomers, (c) => c.id);
    }

    // 6. Sales
    if (data.sales) {
      summary.collections.sales = await batchMigrate('sales', data.sales, (s) => s.id);
    }

    // 7. Sale Items
    if (data.saleItems) {
      summary.collections.saleItems = await batchMigrate('saleItems', data.saleItems, (si) => si.id);
    }

    // 8. Inventory Transactions
    if (data.inventoryTransactions) {
      summary.collections.inventoryTransactions = await batchMigrate(
        'inventoryTransactions',
        data.inventoryTransactions,
        (it) => it.id
      );
    }

    // 9. Expenses
    if (data.expenses) {
      summary.collections.expenses = await batchMigrate('expenses', data.expenses, (e) => e.id);
    }

    // 10. Purchases
    if (data.purchases) {
      summary.collections.purchases = await batchMigrate('purchases', data.purchases, (p) => p.id);
    }

    // 11. Users
    if (data.users) {
      summary.collections.users = await batchMigrate('users', data.users, (u) => u.id);
    }

    // 12. Audit Logs
    if (data.auditLogs) {
      summary.collections.auditLogs = await batchMigrate('auditLogs', data.auditLogs, (a) => a.id);
    }

    // 13. Suppliers
    if (data.suppliers) {
      (summary.collections as any).suppliers = await batchMigrate('suppliers', data.suppliers, (s) => s.id);
    }

    // 14. Online Orders
    if (data.onlineOrders) {
      (summary.collections as any).onlineOrders = await batchMigrate('onlineOrders', data.onlineOrders, (o) => o.id);
    }

    summary.success = true;
    summary.message = 'Successfully migrated all records to Firebase Firestore with zero duplication.';
  } catch (err: any) {
    summary.success = false;
    summary.message = `Migration failed: ${err.message}`;
    summary.errors?.push(err.stack || String(err));
  }

  return summary;
}

// Allow direct CLI invocation
if (process.argv[1] && process.argv[1].endsWith('migrateToFirestore.ts')) {
  runFirestoreMigration()
    .then((res) => {
      console.log('Migration Result:', JSON.stringify(res, null, 2));
      process.exit(res.success ? 0 : 1);
    })
    .catch((err) => {
      console.error('Fatal CLI migration error:', err);
      process.exit(1);
    });
}
