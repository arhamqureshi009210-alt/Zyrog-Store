import { initializeApp, getApps } from 'firebase/app';
import { getAnalytics, isSupported } from 'firebase/analytics';
import { getFirestore } from 'firebase/firestore';
import appletConfig from '../../firebase-applet-config.json';

export const firebaseConfig = {
  apiKey: appletConfig.apiKey,
  authDomain: appletConfig.authDomain,
  projectId: appletConfig.projectId,
  storageBucket: appletConfig.storageBucket,
  messagingSenderId: appletConfig.messagingSenderId,
  appId: appletConfig.appId,
  ...(appletConfig.measurementId ? { measurementId: appletConfig.measurementId } : {}),
};

// Initialize Firebase ([DEFAULT] app specifically, safe when other named Firebase apps exist)
export const app = getApps().find((a) => a.name === '[DEFAULT]') || initializeApp(firebaseConfig);

// Connect to the exact provisioned Cloud Firestore database ID from firebase-applet-config.json
export const firestore =
  appletConfig.firestoreDatabaseId && appletConfig.firestoreDatabaseId !== '(default)'
    ? getFirestore(app, appletConfig.firestoreDatabaseId)
    : getFirestore(app);

let analyticsInstance: any = null;
if (typeof window !== 'undefined' && appletConfig.measurementId) {
  isSupported()
    .then((yes) => {
      if (yes) {
        analyticsInstance = getAnalytics(app);
      }
    })
    .catch(() => {});
}

export const analytics = analyticsInstance;
