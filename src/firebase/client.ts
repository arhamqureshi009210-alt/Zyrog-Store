// Import the functions you need from the SDKs you need
import { initializeApp, getApps } from "firebase/app";
import { getAnalytics, isSupported } from "firebase/analytics";
import { getFirestore } from "firebase/firestore";

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
export const firebaseConfig = {
  apiKey: "AIzaSyCzLrY3z_ZxEY-3VzRW7QUTOd6tDbAf5JI",
  authDomain: "zyrog-pos.firebaseapp.com",
  projectId: "zyrog-pos",
  storageBucket: "zyrog-pos.firebasestorage.app",
  messagingSenderId: "323018024586",
  appId: "1:323018024586:web:47f8a3dc28cfa486bcaf73",
  measurementId: "G-12D3BJ5NN2"
};

// Initialize Firebase ([DEFAULT] app specifically, safe when other named Firebase apps exist)
export const app = getApps().find((a) => a.name === '[DEFAULT]') || initializeApp(firebaseConfig);

// Initialize Firestore
export const firestore = getFirestore(app);

// Initialize Analytics (safe for browser environments)
let analyticsInstance: any = null;
if (typeof window !== 'undefined') {
  isSupported()
    .then((yes) => {
      if (yes) {
        analyticsInstance = getAnalytics(app);
        console.log('[Firebase Client]: Analytics initialized successfully for zyrog-pos');
      }
    })
    .catch(() => {});
}

export const analytics = analyticsInstance;
