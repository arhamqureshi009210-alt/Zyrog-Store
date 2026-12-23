import {
  createFirestoreRepository,
  firestoreSettingsRepository,
} from './firestoreStore';
import {
  createModelRepository,
  settingsRepository as localSettingsRepository,
  DatabaseSchema,
} from './localStore';
import {
  getActiveFirebaseToken,
  isAdminSdkActive,
  isFirestoreConfigured,
} from '../server/firebase';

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

/**
 * Only permit ephemeral local fallback for completely unauthenticated calls
 * when the Admin SDK is absent (e.g., anonymous rate-limits or public guest ops).
 * NEVER silently swallow Firestore failures for authenticated Admin/Staff/User requests
 * or flip a global flag that poisons subsequent requests!
 */
function canFallbackUnauthenticated(err: any): boolean {
  if (!isFirestoreConfigured) return true;
  if (isAdminSdkActive) return false;
  if (getActiveFirebaseToken()) return false;
  return isFirestorePermissionOrConnectionError(err);
}

function createResilientRepository<T extends { id?: string }>(
  collectionName: keyof DatabaseSchema & string,
  idPrefix: string
) {
  const remote = createFirestoreRepository<T>(collectionName, idPrefix);
  const local = createModelRepository<T>(collectionName, idPrefix);

  async function withCloudPrimary<R>(fn: (repo: typeof remote) => Promise<R>): Promise<R> {
    await ensureConnected();
    if (!isFirestoreConfigured) {
      return fn(local as any);
    }
    try {
      return await fn(remote);
    } catch (err: any) {
      if (canFallbackUnauthenticated(err)) {
        return fn(local as any);
      }
      throw err;
    }
  }

  return {
    findMany: (args?: any) => withCloudPrimary((r) => r.findMany(args)),
    findFirst: (args?: any) => withCloudPrimary((r) => r.findFirst(args)),
    findUnique: (args: any) => withCloudPrimary((r) => r.findUnique(args)),
    create: (args: any) => withCloudPrimary((r) => r.create(args)),
    update: (args: any) => withCloudPrimary((r) => r.update(args)),
    delete: (args: any) => withCloudPrimary((r) => r.delete(args)),
    upsert: (args: any) => withCloudPrimary((r) => r.upsert(args)),
    count: (args?: any) => withCloudPrimary((r) => r.count(args)),
  };
}

const resilientSettingsRepository = {
  async findUnique(args: { where: { key: string } }) {
    await ensureConnected();
    if (!isFirestoreConfigured) return localSettingsRepository.findUnique(args);
    try {
      return await firestoreSettingsRepository.findUnique(args);
    } catch (err: any) {
      if (canFallbackUnauthenticated(err)) {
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
    if (!isFirestoreConfigured) return localSettingsRepository.upsert(args);
    try {
      return await firestoreSettingsRepository.upsert(args);
    } catch (err: any) {
      if (canFallbackUnauthenticated(err)) {
        return localSettingsRepository.upsert(args);
      }
      throw err;
    }
  },
};

export function isUsingLocalStore(): boolean {
  return !isFirestoreConfigured;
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
          await createFirestoreRepository('storefrontProducts', 'prod').count();
          console.log('[Prisma Layer]: Connected to Firebase Cloud Firestore backend.');
        } catch (err: any) {
          console.warn(`[Prisma Layer]: Startup Firestore check notice: ${err.message}`);
        }
      } else {
        console.warn('[Prisma Layer Notice]: Firestore not configured. Using local JSON store.');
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
