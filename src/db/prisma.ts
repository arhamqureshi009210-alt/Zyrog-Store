import {
  createFirestoreRepository,
  firestoreSettingsRepository,
} from './firestoreStore';
import {
  createModelRepository,
  settingsRepository as localSettingsRepository,
  DatabaseSchema,
} from './localStore';
import { isFirestoreConfigured, shutdownClientFirestore } from '../server/firebase';

let useLocalFallback = !isFirestoreConfigured;
let connectPromise: Promise<void> | null = null;

async function ensureConnected() {
  if (!connectPromise) {
    connectPromise = prisma.$connect();
  }
  await connectPromise;
}

function isFirestorePermissionOrConnectionError(err: any): boolean {
  const msg = String(err?.message || err || '').toLowerCase();
  const code = String(err?.code || '').toLowerCase();
  return (
    code === 'permission-denied' ||
    code === 'unauthenticated' ||
    code === 'unavailable' ||
    msg.includes('missing or insufficient permissions') ||
    msg.includes('permission_denied') ||
    msg.includes('firestore is not configured') ||
    msg.includes('could not reach cloud firestore')
  );
}

function createResilientRepository<T extends { id?: string }>(
  collectionName: keyof DatabaseSchema & string,
  idPrefix: string
) {
  const remote = createFirestoreRepository<T>(collectionName, idPrefix);
  const local = createModelRepository<T>(collectionName, idPrefix);

  async function withFallback<R>(fn: (repo: typeof remote) => Promise<R>): Promise<R> {
    await ensureConnected();
    if (useLocalFallback) {
      return fn(local as any);
    }
    try {
      return await fn(remote);
    } catch (err: any) {
      if (isFirestorePermissionOrConnectionError(err)) {
        if (!useLocalFallback) {
          useLocalFallback = true;
          void shutdownClientFirestore();
          console.warn(
            `[Database Fallback]: Firestore unavailable (${err.message}). Using persistent local store (src/db/database.json).`
          );
        }
        return fn(local as any);
      }
      throw err;
    }
  }

  return {
    findMany: (args?: any) => withFallback((r) => r.findMany(args)),
    findFirst: (args?: any) => withFallback((r) => r.findFirst(args)),
    findUnique: (args: any) => withFallback((r) => r.findUnique(args)),
    create: (args: any) => withFallback((r) => r.create(args)),
    update: (args: any) => withFallback((r) => r.update(args)),
    delete: (args: any) => withFallback((r) => r.delete(args)),
    upsert: (args: any) => withFallback((r) => r.upsert(args)),
    count: (args?: any) => withFallback((r) => r.count(args)),
  };
}

const resilientSettingsRepository = {
  async findUnique(args: { where: { key: string } }) {
    await ensureConnected();
    if (useLocalFallback) return localSettingsRepository.findUnique(args);
    try {
      return await firestoreSettingsRepository.findUnique(args);
    } catch (err: any) {
      if (isFirestorePermissionOrConnectionError(err)) {
        useLocalFallback = true;
        return localSettingsRepository.findUnique(args);
      }
      throw err;
    }
  },
  async upsert(args: {
    where: { key: string };
    update: { value: string };
    create: { key: string; value: string };
  }) {
    await ensureConnected();
    if (useLocalFallback) return localSettingsRepository.upsert(args);
    try {
      return await firestoreSettingsRepository.upsert(args);
    } catch (err: any) {
      if (isFirestorePermissionOrConnectionError(err)) {
        useLocalFallback = true;
        return localSettingsRepository.upsert(args);
      }
      throw err;
    }
  },
};

export function isUsingLocalStore(): boolean {
  return useLocalFallback;
}

export const prisma: any = {
  setting: resilientSettingsRepository,
  mlSize: createResilientRepository('mlSizes', 'size'),
  fragrance: createResilientRepository('fragrances', 'frag'),
  bottle: createResilientRepository('bottles', 'bottle'),
  customer: createResilientRepository('customers', 'cust'),
  sale: createResilientRepository('sales', 'sale'),
  saleItem: createResilientRepository('saleItems', 'item'),
  inventoryTransaction: createResilientRepository('inventoryTransactions', 'tx'),
  expense: createResilientRepository('expenses', 'exp'),
  purchase: createResilientRepository('purchases', 'purch'),
  user: createResilientRepository('users', 'usr'),
  auditLog: createResilientRepository('auditLogs', 'log'),
  supplier: createResilientRepository('suppliers', 'sup'),
  onlineOrder: createResilientRepository('onlineOrders', 'order'),
  storefrontProduct: createResilientRepository('storefrontProducts', 'prod'),
  saleClaim: createResilientRepository('saleClaims', 'claim'),
  backup: createResilientRepository('backups', 'bkp'),
  rateLimit: createResilientRepository('rateLimits', 'rl'),
  discountCode: createResilientRepository('discountCodes', 'disc'),
  review: createResilientRepository('reviews', 'rev'),
  restockAlert: createResilientRepository('restockAlerts', 'rsk'),
  stockAlertAck: createResilientRepository('stockAlertAcks', 'ack'),

  async $connect() {
    if (connectPromise) return connectPromise;
    connectPromise = (async () => {
      if (isFirestoreConfigured) {
        try {
          await createFirestoreRepository('users', 'usr').count();
          useLocalFallback = false;
          console.log('[Prisma Layer]: Connected to Firebase Firestore backend.');
        } catch (err: any) {
          if (isFirestorePermissionOrConnectionError(err)) {
            useLocalFallback = true;
            await shutdownClientFirestore();
            console.warn(
              `[Prisma Layer]: Firestore returned "${err.message}". Using local persistent JSON store.`
            );
          }
        }
      } else {
        useLocalFallback = true;
        await shutdownClientFirestore();
        console.warn('[Prisma Layer Notice]: Firestore not configured. Using local persistent JSON store.');
      }
    })();
    return connectPromise;
  },

  async $disconnect() {
    return Promise.resolve();
  },

  async $transaction(arg: any) {
    if (typeof arg === 'function') {
      return arg(prisma);
    }
    if (Array.isArray(arg)) {
      return Promise.all(arg);
    }
    return arg;
  },

  async $queryRaw(..._args: any[]) {
    return Promise.resolve([{ '?column?': 1 }]);
  },
};

export default prisma;
