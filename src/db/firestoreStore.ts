import { db, isFirestoreConfigured } from '../server/firebase';

function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 7)}`;
}

function stripUndefined(val: any): any {
  if (val === undefined) return undefined;
  if (val === null || typeof val !== 'object') return val;
  if (val instanceof Date) return val;
  if (Array.isArray(val)) {
    return val.map((item) => stripUndefined(item)).filter((item) => item !== undefined);
  }
  const clean: Record<string, any> = {};
  for (const [k, v] of Object.entries(val)) {
    const cleaned = stripUndefined(v);
    if (cleaned !== undefined) {
      clean[k] = cleaned;
    }
  }
  return clean;
}

function assertFirestoreConnected() {
  if (!isFirestoreConfigured || !db) {
    throw new Error(
      'Firebase Firestore is not configured. Please set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY in your server environment variables.'
    );
  }
}

// Helper to filter objects matching where clauses identically to Prisma/relational filters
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

function projectIncludedDoc(docData: any, includeSpec: any, stripPassword = false) {
  if (!docData) return null;
  if (includeSpec && typeof includeSpec === 'object' && includeSpec.select) {
    const selected: Record<string, any> = {};
    for (const [k, v] of Object.entries(includeSpec.select)) {
      if (v) selected[k] = docData[k];
    }
    return selected;
  }
  if (stripPassword && 'passwordHash' in docData) {
    const { passwordHash: _omit, ...safe } = docData;
    return safe;
  }
  return docData;
}

// Enrich item with relational fields (with per-query deduplication cache to avoid N+1 HTTP bursts)
async function enrichFirestoreDoc(
  item: any,
  collectionName: string,
  include?: Record<string, any>,
  select?: Record<string, boolean>,
  docCache?: Map<string, Promise<any>>
) {
  if (!item) return null;
  const clone = { ...item };

  const getCachedDoc = (col: string, id: string): Promise<any> => {
    const cacheKey = `${col}:${id}`;
    if (docCache?.has(cacheKey)) {
      return docCache.get(cacheKey)!;
    }
    const promise = db!
      .collection(col)
      .doc(id)
      .get()
      .then((d) => (d.exists ? d.data() : null));
    docCache?.set(cacheKey, promise);
    return promise;
  };

  if (include && db) {
    if (collectionName === 'sales' && include.items) {
      const itemsSnapshot = await db
        .collection('saleItems')
        .where('saleId', '==', clone.id)
        .get();
      clone.items = itemsSnapshot.docs.map((d) => d.data());
    }
    if (collectionName === 'sales' && include.customer && clone.customerId) {
      const custData = await getCachedDoc('customers', clone.customerId);
      clone.customer = projectIncludedDoc(custData, include.customer);
    }
    if (collectionName === 'inventoryTransactions' && include.fragrance && clone.itemType === 'FRAGRANCE') {
      const fragData = await getCachedDoc('fragrances', clone.itemId);
      clone.fragrance = projectIncludedDoc(fragData, include.fragrance);
    }
    if (collectionName === 'inventoryTransactions' && include.bottle && clone.itemType === 'BOTTLE') {
      const bottleData = await getCachedDoc('bottles', clone.itemId);
      clone.bottle = projectIncludedDoc(bottleData, include.bottle);
    }
    if (collectionName === 'auditLogs' && include.user && clone.userId) {
      const userData = await getCachedDoc('users', clone.userId);
      clone.user = projectIncludedDoc(userData, include.user, true);
    }
  }

  if (select) {
    const selected: Record<string, any> = {};
    for (const [k, v] of Object.entries(select)) {
      if (v) selected[k] = clone[k];
    }
    return selected;
  }

  return clone;
}

export function createFirestoreRepository<T extends { id?: string }>(
  collectionName: string,
  idPrefix: string
) {
  return {
    async findMany(args: {
      where?: Record<string, any>;
      orderBy?: Record<string, 'asc' | 'desc'> | Record<string, 'asc' | 'desc'>[];
      take?: number;
      skip?: number;
      include?: Record<string, any>;
      select?: Record<string, boolean>;
    } = {}): Promise<T[]> {
      assertFirestoreConnected();

      // Optimize direct ID lookup
      if (args.where?.id && typeof args.where.id === 'string' && Object.keys(args.where).length === 1) {
        const doc = await db!.collection(collectionName).doc(args.where.id).get();
        if (!doc.exists) return [];
        const enriched = await enrichFirestoreDoc(doc.data(), collectionName, args.include, args.select);
        return [enriched as T];
      }

      // Push down first simple equality filter to Firestore so rule-restricted lists (e.g. status == 'approved') pass
      let snapshot: { docs: Array<{ id: string; data(): any }> };
      const simpleEntry = args.where
        ? Object.entries(args.where).find(
            ([k, v]) =>
              k !== 'OR' &&
              k !== 'AND' &&
              v !== undefined &&
              v !== null &&
              (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean')
          )
        : undefined;

      if (simpleEntry) {
        snapshot = await db!.collection(collectionName).where(simpleEntry[0], '==', simpleEntry[1]).get();
      } else {
        snapshot = await db!.collection(collectionName).get();
      }

      let list: any[] = snapshot.docs.map((doc) => doc.data());

      // In-memory filter with matching rules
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

      // Relation includes with shared per-query cache (prevents N+1 proxy bursts)
      const docCache = new Map<string, Promise<any>>();
      const enriched = await Promise.all(
        list.map((item) => enrichFirestoreDoc(item, collectionName, args.include, args.select, docCache))
      );
      return enriched as T[];
    },

    async findFirst(args: {
      where?: Record<string, any>;
      orderBy?: Record<string, 'asc' | 'desc'>;
      include?: Record<string, any>;
      select?: Record<string, boolean>;
    } = {}): Promise<T | null> {
      assertFirestoreConnected();

      if (args.where?.id && typeof args.where.id === 'string' && Object.keys(args.where).length === 1) {
        const doc = await db!.collection(collectionName).doc(args.where.id).get();
        if (!doc.exists) return null;
        return (await enrichFirestoreDoc(doc.data(), collectionName, args.include, args.select)) as T;
      }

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
      assertFirestoreConnected();

      const now = new Date().toISOString();
      const id = args.data.id || generateId(idPrefix);
      const newItem: any = stripUndefined({
        id,
        ...args.data,
        createdAt: args.data.createdAt || now,
        updatedAt: now,
      });

      // Handle nested create (e.g. sale.items)
      if (collectionName === 'sales' && args.data.items?.create) {
        const rawItems = Array.isArray(args.data.items.create)
          ? args.data.items.create
          : [args.data.items.create];

        const batch = db!.batch();
        for (const si of rawItems) {
          const itemId = si.id || generateId('item');
          const saleItemDoc = stripUndefined({
            id: itemId,
            saleId: id,
            ...si,
            createdAt: now,
          });
          const itemRef = db!.collection('saleItems').doc(itemId);
          batch.set(itemRef, saleItemDoc);
        }
        await batch.commit();
        delete newItem.items;
      }

      await db!.collection(collectionName).doc(id).set(newItem);
      return (await enrichFirestoreDoc(newItem, collectionName, args.include, args.select)) as T;
    },

    async update(args: {
      where: Record<string, any>;
      data: any;
      include?: Record<string, boolean>;
      select?: Record<string, boolean>;
    }): Promise<T> {
      assertFirestoreConnected();

      const existing = await this.findFirst({ where: args.where });
      if (!existing) {
        throw new Error(`Record to update not found in Firestore collection '${collectionName}'.`);
      }

      const now = new Date().toISOString();
      const appliedData = { ...args.data };
      for (const [key, val] of Object.entries(appliedData)) {
        if (val !== null && typeof val === 'object' && !Array.isArray(val) && !(val instanceof Date)) {
          if ('increment' in val && typeof (val as any).increment === 'number') {
            appliedData[key] = (Number((existing as any)[key]) || 0) + (val as any).increment;
          } else if ('decrement' in val && typeof (val as any).decrement === 'number') {
            appliedData[key] = (Number((existing as any)[key]) || 0) - (val as any).decrement;
          } else if ('set' in val) {
            appliedData[key] = (val as any).set;
          }
        }
      }
      const updated = stripUndefined({
        ...existing,
        ...appliedData,
        updatedAt: now,
      });

      await db!.collection(collectionName).doc(existing.id!).set(updated, { merge: true });
      return (await enrichFirestoreDoc(updated, collectionName, args.include, args.select)) as T;
    },

    async delete(args: { where: Record<string, any> }): Promise<T> {
      assertFirestoreConnected();

      const existing = await this.findFirst({ where: args.where });
      if (!existing) {
        throw new Error(`Record to delete not found in Firestore collection '${collectionName}'.`);
      }

      await db!.collection(collectionName).doc(existing.id!).delete();
      return existing;
    },

    async count(args: { where?: Record<string, any> } = {}): Promise<number> {
      assertFirestoreConnected();

      if (!args.where || Object.keys(args.where).length === 0) {
        const countSnapshot = await db!.collection(collectionName).count().get();
        return countSnapshot.data().count;
      }
      const items = await this.findMany({ where: args.where });
      return items.length;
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
      }
      return this.create({ data: args.create, include: args.include, select: args.select });
    },
  };
}

export const firestoreSettingsRepository = {
  async findUnique(args: { where: { key: string } }): Promise<any> {
    assertFirestoreConnected();

    const doc = await db!.collection('settings').doc(args.where.key).get();
    if (doc.exists) {
      return doc.data();
    }
    return null;
  },

  async upsert(args: {
    where: { key: string };
    update: { value: string };
    create: { key: string; value: string };
  }): Promise<any> {
    assertFirestoreConnected();

    const key = args.where.key;
    const existing = await this.findUnique(args);
    const value = existing
      ? (args.update.value !== undefined ? args.update.value : existing.value)
      : args.create.value;
    const record = stripUndefined({
      key,
      value,
      updatedAt: new Date().toISOString(),
    });
    await db!.collection('settings').doc(key).set(record, { merge: true });
    return record;
  },
};
