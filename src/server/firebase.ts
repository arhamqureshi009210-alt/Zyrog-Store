import { initializeApp as initAdminApp, getApps as getAdminApps, cert, applicationDefault } from 'firebase-admin/app';
import { getFirestore as getAdminFirestore } from 'firebase-admin/firestore';
import { initializeApp as initClientApp, getApps as getClientApps } from 'firebase/app';
import {
  getFirestore as getClientFirestore,
  terminate,
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  deleteDoc,
  writeBatch,
  query,
  where,
  getCountFromServer,
} from 'firebase/firestore';
import dotenv from 'dotenv';

dotenv.config();

export interface FirestoreCompatDoc {
  exists: boolean;
  id: string;
  data(): any;
}

export interface FirestoreCompatDocRef {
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

let db: any = null;
let clientFirestoreInstance: any = null;
let isFirestoreConfigured = false;
let initError: string | null = null;

export async function shutdownClientFirestore(): Promise<void> {
  if (clientFirestoreInstance) {
    const instance = clientFirestoreInstance;
    clientFirestoreInstance = null;
    try {
      await terminate(instance);
    } catch {
      // Ignore cleanup errors during shutdown/fallback
    }
  }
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

// Client configuration provided by the user for project "zyrog-pos"
export const userFirebaseWebConfig = {
  apiKey: "AIzaSyCzLrY3z_ZxEY-3VzRW7QUTOd6tDbAf5JI",
  authDomain: "zyrog-pos.firebaseapp.com",
  projectId: process.env.FIREBASE_PROJECT_ID || "zyrog-pos",
  storageBucket: "zyrog-pos.firebasestorage.app",
  messagingSenderId: "323018024586",
  appId: "1:323018024586:web:47f8a3dc28cfa486bcaf73",
  measurementId: "G-12D3BJ5NN2"
};

function createClientCompatDb(clientDbInstance: any): UnifiedFirestore {
  return {
    collection(colName: string): FirestoreCompatCollection {
      const colRef = collection(clientDbInstance, colName);
      return {
        async get() {
          const snap = await getDocs(colRef);
          return {
            docs: snap.docs.map((d) => ({ id: d.id, data: () => d.data() })),
          };
        },
        doc(docId: string): FirestoreCompatDocRef {
          const docRef = doc(clientDbInstance, colName, docId);
          return {
            _docRef: docRef,
            async get() {
              const snap = await getDoc(docRef);
              return {
                exists: snap.exists(),
                id: snap.id,
                data: () => snap.data(),
              };
            },
            async set(data: any, options?: { merge?: boolean }) {
              return setDoc(docRef, data, options || {});
            },
            async delete() {
              return deleteDoc(docRef);
            },
          };
        },
        where(field: string, op: any, val: any) {
          const validOp = op === '==' ? '==' : op;
          const q = query(colRef, where(field, validOp, val));
          return {
            async get() {
              const snap = await getDocs(q);
              return {
                docs: snap.docs.map((d) => ({ id: d.id, data: () => d.data() })),
              };
            },
          };
        },
        count() {
          return {
            async get() {
              try {
                const snap = await getCountFromServer(colRef);
                return {
                  data: () => ({ count: snap.data().count }),
                };
              } catch (err: any) {
                const code = String(err?.code || '').toLowerCase();
                const msg = String(err?.message || '').toLowerCase();
                if (
                  code === 'permission-denied' ||
                  code === 'unauthenticated' ||
                  msg.includes('permission')
                ) {
                  throw err;
                }
                const all = await getDocs(colRef);
                return {
                  data: () => ({ count: all.size }),
                };
              }
            },
          };
        },
      };
    },
    batch(): FirestoreCompatBatch {
      const b = writeBatch(clientDbInstance);
      return {
        set(docRefHolder: any, data: any, options?: { merge?: boolean }) {
          const target = docRefHolder._docRef || docRefHolder;
          b.set(target, data, options || {});
        },
        async commit() {
          return b.commit();
        },
      };
    },
  };
}

try {
  const projectId = process.env.FIREBASE_PROJECT_ID || 'zyrog-pos';
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = cleanPrivateKey(process.env.FIREBASE_PRIVATE_KEY);

  // Strategy 1: Firebase Admin Service Account (if provided in env)
  if (clientEmail && privateKey) {
    if (!getAdminApps().length) {
      initAdminApp({
        credential: cert({
          projectId,
          clientEmail,
          privateKey,
        }),
      });
    }
    db = getAdminFirestore();
    db.settings({ ignoreUndefinedProperties: true });
    isFirestoreConfigured = true;
    console.log(`[Firebase]: Successfully connected to Firestore via Admin SDK for project '${projectId}'`);
  } else {
    // Strategy 2: Firebase Web SDK connection using user's zyrog-pos project configuration
    const clientApp = getClientApps().find((a) => a.name === '[DEFAULT]') || initClientApp(userFirebaseWebConfig);
    const rawClientDb = getClientFirestore(clientApp);
    clientFirestoreInstance = rawClientDb;
    db = createClientCompatDb(rawClientDb);
    isFirestoreConfigured = true;
    console.log(`[Firebase]: Successfully connected to Firestore for project '${userFirebaseWebConfig.projectId}' (Persistent Cloud Database)`);
  }
} catch (error: any) {
  initError = error.message || String(error);
  console.error('[Firebase Initialization Error]:', error.message);
  isFirestoreConfigured = false;
}

export { db, isFirestoreConfigured, initError };
