import fs from 'fs';
import path from 'path';
import { AsyncLocalStorage } from 'async_hooks';
import { initializeApp as initAdminApp, getApps as getAdminApps, cert } from 'firebase-admin/app';
import { getFirestore as getAdminFirestore } from 'firebase-admin/firestore';
import dotenv from 'dotenv';

dotenv.config();

export interface FirestoreCompatDoc {
  exists: boolean;
  id: string;
  data(): any;
}

export interface FirestoreCompatDocRef {
  _docPath?: string;
  _docRef: any;
  get(): Promise<FirestoreCompatDoc>;
  set(data: any, options?: { merge?: boolean }): Promise<any>;
  delete(): Promise<any>;
}

export interface FirestoreCompatCollection {
  get(): Promise<{ docs: Array<{ id: string; data(): any }> }>;
  doc(docId: string): FirestoreCompatDocRef;
  where(field: string, op: any, val: any): {
    get(): Promise<{ docs: Array<{ id: string; data(): any }> }>;
  };
  count(): {
    get(): Promise<{ data(): { count: number } }>;
  };
}

export interface FirestoreCompatBatch {
  set(docRefHolder: any, data: any, options?: { merge?: boolean }): void;
  commit(): Promise<any>;
}

export interface UnifiedFirestore {
  collection(colName: string): FirestoreCompatCollection;
  batch(): FirestoreCompatBatch;
  settings?(opts: any): void;
}

interface LoadedFirebaseConfig {
  projectId: string;
  databaseId: string;
  apiKey: string;
  authDomain: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
}

function loadFirebaseAppletConfig(): LoadedFirebaseConfig {
  let fileCfg: any = {};
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      fileCfg = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    }
  } catch (err: any) {
    console.warn('[Firebase Config Notice]: Could not read firebase-applet-config.json:', err.message);
  }

  const projectId = process.env.FIREBASE_PROJECT_ID || fileCfg.projectId || 'mythical-minutia-kdtd0';
  const databaseId =
    process.env.FIRESTORE_DATABASE_ID || fileCfg.firestoreDatabaseId || '(default)';

  return {
    projectId,
    databaseId,
    apiKey: process.env.FIREBASE_API_KEY || fileCfg.apiKey || '',
    authDomain: fileCfg.authDomain || `${projectId}.firebaseapp.com`,
    storageBucket: fileCfg.storageBucket || `${projectId}.firebasestorage.app`,
    messagingSenderId: fileCfg.messagingSenderId || '',
    appId: fileCfg.appId || '',
  };
}

export const firebaseAppletConfig = loadFirebaseAppletConfig();
export const activeProjectId = firebaseAppletConfig.projectId;
export const activeDatabaseId = firebaseAppletConfig.databaseId;

export const userFirebaseWebConfig = {
  apiKey: firebaseAppletConfig.apiKey,
  authDomain: firebaseAppletConfig.authDomain,
  projectId: firebaseAppletConfig.projectId,
  storageBucket: firebaseAppletConfig.storageBucket,
  messagingSenderId: firebaseAppletConfig.messagingSenderId,
  appId: firebaseAppletConfig.appId,
  firestoreDatabaseId: firebaseAppletConfig.databaseId,
};

// Request-scoped Firebase ID Token propagation (enables verified user rules in Firestore REST API)
const firebaseTokenStorage = new AsyncLocalStorage<string | null>();

export function runWithFirebaseToken<T>(token: string | null | undefined, fn: () => T): T {
  const cleaned = typeof token === 'string' && token.trim().length > 20 ? token.trim() : null;
  return firebaseTokenStorage.run(cleaned, fn);
}

export function getActiveFirebaseToken(): string | null {
  return firebaseTokenStorage.getStore() || null;
}

export function cleanPrivateKey(rawKey?: string): string | undefined {
  if (!rawKey) return undefined;
  let key = rawKey.trim();
  if ((key.startsWith('"') && key.endsWith('"')) || (key.startsWith("'") && key.endsWith("'"))) {
    key = key.slice(1, -1);
  }
  key = key.replace(/\\n/g, '\n');
  return key;
}

export async function shutdownClientFirestore(): Promise<void> {
  // No-op for stateless Firestore REST / Admin transports
}

// ---------------------------------------------------------------------------
// Firestore JSON Value Encoder & Decoder for Cloud Firestore v1 REST API
// ---------------------------------------------------------------------------
function toFirestoreValue(val: any): any {
  if (val === null || val === undefined) {
    return { nullValue: null };
  }
  if (val instanceof Date) {
    return { stringValue: val.toISOString() };
  }
  if (typeof val === 'boolean') {
    return { booleanValue: val };
  }
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return { integerValue: '0' };
    if (Number.isInteger(val) && Math.abs(val) <= 9_007_199_254_740_991) {
      return { integerValue: String(val) };
    }
    return { doubleValue: val };
  }
  if (typeof val === 'string') {
    return { stringValue: val };
  }
  if (Array.isArray(val)) {
    return {
      arrayValue: {
        values: val.filter((v) => v !== undefined).map((v) => toFirestoreValue(v)),
      },
    };
  }
  if (typeof val === 'object') {
    const fields: Record<string, any> = {};
    for (const [k, v] of Object.entries(val)) {
      if (v !== undefined) {
        fields[k] = toFirestoreValue(v);
      }
    }
    return { mapValue: Object.keys(fields).length > 0 ? { fields } : {} };
  }
  return { stringValue: String(val) };
}

function encodeFields(data: Record<string, any>): Record<string, any> {
  const fields: Record<string, any> = {};
  for (const [k, v] of Object.entries(data || {})) {
    if (v !== undefined) {
      fields[k] = toFirestoreValue(v);
    }
  }
  return fields;
}

function fromFirestoreValue(v: any): any {
  if (!v || typeof v !== 'object') return null;
  if ('nullValue' in v) return null;
  if ('stringValue' in v) return v.stringValue;
  if ('booleanValue' in v) return Boolean(v.booleanValue);
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('timestampValue' in v) return v.timestampValue;
  if ('arrayValue' in v) {
    return Array.isArray(v.arrayValue?.values)
      ? v.arrayValue.values.map((item: any) => fromFirestoreValue(item))
      : [];
  }
  if ('mapValue' in v) {
    const out: Record<string, any> = {};
    const fields = v.mapValue?.fields || {};
    for (const [k, child] of Object.entries(fields)) {
      out[k] = fromFirestoreValue(child);
    }
    return out;
  }
  return null;
}

function decodeDocument(docObj: any): { id: string; data: any } {
  const name: string = String(docObj?.name || '');
  const parts = name.split('/');
  const id = parts[parts.length - 1] || '';
  const data: Record<string, any> = {};
  const fields = docObj?.fields || {};
  for (const [k, v] of Object.entries(fields)) {
    data[k] = fromFirestoreValue(v);
  }
  if (!data.id && id) {
    data.id = id;
  }
  return { id, data };
}

function makeFirestoreError(status: number, jsonBody: any, fallbackMsg: string): Error & { code: string } {
  const apiStatus = String(jsonBody?.error?.status || jsonBody?.[0]?.error?.status || '').toUpperCase();
  const apiMsg = jsonBody?.error?.message || jsonBody?.[0]?.error?.message || fallbackMsg;
  const err = new Error(apiMsg) as Error & { code: string };
  if (status === 401 || apiStatus === 'UNAUTHENTICATED') {
    err.code = 'unauthenticated';
  } else if (status === 403 || apiStatus === 'PERMISSION_DENIED') {
    err.code = 'permission-denied';
  } else if (status === 404 || apiStatus === 'NOT_FOUND') {
    err.code = 'not-found';
  } else if (status === 503 || status === 504 || apiStatus === 'UNAVAILABLE') {
    err.code = 'unavailable';
  } else {
    err.code = apiStatus ? apiStatus.toLowerCase().replace(/_/g, '-') : 'firestore-error';
  }
  return err;
}

function createTokenAwareRestFirestore(projectId: string, databaseId: string): UnifiedFirestore {
  const dbPath = `projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(databaseId)}/documents`;
  const baseUrl = `https://firestore.googleapis.com/v1/${dbPath}`;

  async function firestoreFetch(url: string, init: RequestInit = {}): Promise<Response> {
    const token = getActiveFirebaseToken();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(init.headers as Record<string, string> | undefined),
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const method = String(init.method || 'GET').toUpperCase();
    const isSafeRead =
      method === 'GET' ||
      url.endsWith(':runQuery') ||
      url.endsWith(':runAggregationQuery');
    const maxAttempts = isSafeRead ? 3 : 1;

    let lastErr: any;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const res = await fetch(url, { ...init, headers });
        if (isSafeRead && attempt < maxAttempts && (res.status === 502 || res.status === 503 || res.status === 504)) {
          await new Promise((r) => setTimeout(r, attempt === 1 ? 250 : 600));
          continue;
        }
        return res;
      } catch (err: any) {
        lastErr = err;
        const msg = `${err?.name || ''} ${err?.message || ''} ${err?.cause?.name || ''} ${err?.cause?.message || ''} ${err?.cause?.cause?.message || ''}`;
        const isTransient =
          /fetch failed|abort|tunneling|502|503|504|ECONNRESET|ETIMEDOUT|UND_ERR/i.test(msg);
        if (isSafeRead && attempt < maxAttempts && isTransient) {
          await new Promise((r) => setTimeout(r, attempt === 1 ? 250 : 600));
          continue;
        }
        throw err;
      }
    }
    throw lastErr;
  }

  return {
    collection(colName: string): FirestoreCompatCollection {
      const colSegment = encodeURIComponent(colName);
      return {
        async get() {
          const res = await firestoreFetch(`${baseUrl}:runQuery`, {
            method: 'POST',
            body: JSON.stringify({
              structuredQuery: {
                from: [{ collectionId: colName }],
              },
            }),
          });
          if (!res.ok) {
            const body = await res.json().catch(() => null);
            throw makeFirestoreError(res.status, body, `Firestore LIST ${colName} failed (${res.status})`);
          }
          const rows: any[] = await res.json().catch(() => []);
          const docs: Array<{ id: string; data(): any }> = [];
          for (const row of rows) {
            if (row?.document) {
              const decoded = decodeDocument(row.document);
              docs.push({
                id: decoded.id,
                data: () => decoded.data,
              });
            }
          }
          return { docs };
        },

        doc(docId: string): FirestoreCompatDocRef {
          const cleanId = encodeURIComponent(docId);
          const docPath = `${dbPath}/${colName}/${docId}`;
          const docUrl = `${baseUrl}/${colSegment}/${cleanId}`;
          return {
            _docPath: docPath,
            _docRef: docPath,
            async get() {
              const res = await firestoreFetch(docUrl);
              if (res.status === 404) {
                return {
                  exists: false,
                  id: docId,
                  data: () => undefined,
                };
              }
              if (!res.ok) {
                const body = await res.json().catch(() => null);
                throw makeFirestoreError(res.status, body, `Firestore GET ${colName}/${docId} failed (${res.status})`);
              }
              const json: any = await res.json();
              const decoded = decodeDocument(json);
              return {
                exists: true,
                id: decoded.id || docId,
                data: () => decoded.data,
              };
            },
            async set(data: any, options?: { merge?: boolean }) {
              const cleanData = { ...(data || {}) };
              const fields = encodeFields(cleanData);
              let url = docUrl;
              if (options?.merge) {
                const keys = Object.keys(fields);
                if (keys.length === 0) return {};
                const params = new URLSearchParams();
                for (const k of keys) {
                  params.append('updateMask.fieldPaths', k);
                }
                url = `${docUrl}?${params.toString()}`;
              }
              const res = await firestoreFetch(url, {
                method: 'PATCH',
                body: JSON.stringify({ fields }),
              });
              if (!res.ok) {
                const body = await res.json().catch(() => null);
                throw makeFirestoreError(res.status, body, `Firestore SET ${colName}/${docId} failed (${res.status})`);
              }
              return res.json().catch(() => ({}));
            },
            async delete() {
              const res = await firestoreFetch(docUrl, { method: 'DELETE' });
              if (res.status === 404) return {};
              if (!res.ok) {
                const body = await res.json().catch(() => null);
                throw makeFirestoreError(res.status, body, `Firestore DELETE ${colName}/${docId} failed (${res.status})`);
              }
              return {};
            },
          };
        },

        where(field: string, op: any, val: any) {
          const opMap: Record<string, string> = {
            '==': 'EQUAL',
            '!=': 'NOT_EQUAL',
            '<': 'LESS_THAN',
            '<=': 'LESS_THAN_OR_EQUAL',
            '>': 'GREATER_THAN',
            '>=': 'GREATER_THAN_OR_EQUAL',
            'array-contains': 'ARRAY_CONTAINS',
          };
          const firestoreOp = opMap[String(op)] || 'EQUAL';
          return {
            async get() {
              const res = await firestoreFetch(`${baseUrl}:runQuery`, {
                method: 'POST',
                body: JSON.stringify({
                  structuredQuery: {
                    from: [{ collectionId: colName }],
                    where: {
                      fieldFilter: {
                        field: { fieldPath: field },
                        op: firestoreOp,
                        value: toFirestoreValue(val),
                      },
                    },
                  },
                }),
              });
              if (!res.ok) {
                const body = await res.json().catch(() => null);
                throw makeFirestoreError(res.status, body, `Firestore QUERY ${colName} failed (${res.status})`);
              }
              const rows: any[] = await res.json().catch(() => []);
              const docs: Array<{ id: string; data(): any }> = [];
              for (const row of rows) {
                if (row?.document) {
                  const decoded = decodeDocument(row.document);
                  docs.push({ id: decoded.id, data: () => decoded.data });
                }
              }
              return { docs };
            },
          };
        },

        count() {
          return {
            async get() {
              const res = await firestoreFetch(`${baseUrl}:runAggregationQuery`, {
                method: 'POST',
                body: JSON.stringify({
                  structuredAggregationQuery: {
                    structuredQuery: {
                      from: [{ collectionId: colName }],
                    },
                    aggregations: [{ alias: 'total', count: {} }],
                  },
                }),
              });
              if (!res.ok) {
                const body = await res.json().catch(() => null);
                throw makeFirestoreError(res.status, body, `Firestore COUNT ${colName} failed (${res.status})`);
              }
              const rows: any[] = await res.json().catch(() => []);
              const totalVal = rows?.[0]?.result?.aggregateFields?.total?.integerValue;
              const count = totalVal !== undefined ? Number(totalVal) : 0;
              return { data: () => ({ count }) };
            },
          };
        },
      };
    },

    batch(): FirestoreCompatBatch {
      const pendingWrites: Array<{ docPath: string; data: any; merge: boolean }> = [];
      return {
        set(docRefHolder: any, data: any, options?: { merge?: boolean }) {
          const docPath = String(docRefHolder?._docPath || docRefHolder?._docRef || docRefHolder);
          pendingWrites.push({ docPath, data: { ...(data || {}) }, merge: Boolean(options?.merge) });
        },
        async commit() {
          for (let i = 0; i < pendingWrites.length; i += 450) {
            const chunk = pendingWrites.slice(i, i + 450);
            const writes = chunk.map((item) => {
              const fields = encodeFields(item.data);
              const writeOp: any = {
                update: {
                  name: item.docPath,
                  fields,
                },
              };
              if (item.merge) {
                writeOp.updateMask = { fieldPaths: Object.keys(fields) };
              }
              return writeOp;
            });
            const res = await firestoreFetch(`${baseUrl}:commit`, {
              method: 'POST',
              body: JSON.stringify({ writes }),
            });
            if (!res.ok) {
              const body = await res.json().catch(() => null);
              throw makeFirestoreError(res.status, body, `Firestore BATCH COMMIT failed (${res.status})`);
            }
          }
          return {};
        },
      };
    },
  };
}

let db: any = null;
let isFirestoreConfigured = false;
let isAdminSdkActive = false;
let initError: string | null = null;

try {
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = cleanPrivateKey(process.env.FIREBASE_PRIVATE_KEY);

  // Strategy 1: Firebase Admin Service Account (full privilege bypasses client rules)
  if (clientEmail && privateKey) {
    const adminApp =
      getAdminApps()[0] ||
      initAdminApp({
        credential: cert({
          projectId: activeProjectId,
          clientEmail,
          privateKey,
        }),
      });
    db =
      activeDatabaseId && activeDatabaseId !== '(default)'
        ? getAdminFirestore(adminApp, activeDatabaseId)
        : getAdminFirestore(adminApp);
    db.settings({ ignoreUndefinedProperties: true });
    isFirestoreConfigured = true;
    isAdminSdkActive = true;
    console.log(
      `[Firebase]: Admin SDK connected to project '${activeProjectId}', database '${activeDatabaseId}'`
    );
  } else {
    // Strategy 2: Token-Aware Cloud Firestore REST Transport (uses signed-in Google ID Token on every request)
    db = createTokenAwareRestFirestore(activeProjectId, activeDatabaseId);
    isFirestoreConfigured = true;
    isAdminSdkActive = false;
    console.log(
      `[Firebase]: Connected to Cloud Firestore '${activeProjectId}' (db: '${activeDatabaseId}') via Token-Aware REST transport`
    );
  }
} catch (error: any) {
  initError = error.message || String(error);
  console.error('[Firebase Initialization Error]:', error.message);
  isFirestoreConfigured = false;
  isAdminSdkActive = false;
}

export { db, isFirestoreConfigured, isAdminSdkActive, initError };
