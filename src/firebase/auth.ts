import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut as firebaseSignOut,
  onAuthStateChanged,
} from 'firebase/auth';
import appletConfig from '../../firebase-applet-config.json';

// Dedicated Firebase Auth instance linked to the provisioned OAuth project
const GOOGLE_AUTH_APP_NAME = 'zyrog-google-auth';
const googleAuthApp =
  getApps().find((app) => app.name === GOOGLE_AUTH_APP_NAME) ||
  initializeApp(appletConfig, GOOGLE_AUTH_APP_NAME);

export const googleAuth = getAuth(googleAuthApp);

// Strict in-memory storage ONLY for Google OAuth access tokens (never persisted to localStorage/sessionStorage)
let cachedGmailAccessToken: string | null = null;
let cachedGoogleEmail: string | null = null;

onAuthStateChanged(googleAuth, (user) => {
  if (!user) {
    cachedGmailAccessToken = null;
    cachedGoogleEmail = null;
  } else if (user.email) {
    cachedGoogleEmail = user.email.trim().toLowerCase();
  }
});

/**
 * Resolves the active user's fresh Firebase ID Token (waiting for initial Firebase auth persistence hydration).
 * Returns null if not signed into Google Auth.
 */
export async function getFreshFirebaseIdToken(forceRefresh = false): Promise<string | null> {
  try {
    if (typeof googleAuth.authStateReady === 'function') {
      await googleAuth.authStateReady();
    }
    const user = googleAuth.currentUser;
    if (!user) return null;
    return await user.getIdToken(forceRefresh);
  } catch {
    return null;
  }
}

function buildGoogleProvider(): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  provider.addScope('https://www.googleapis.com/auth/gmail.send');
  provider.addScope('https://www.googleapis.com/auth/userinfo.email');
  provider.addScope('https://www.googleapis.com/auth/userinfo.profile');
  provider.addScope('https://www.googleapis.com/auth/spreadsheets');
  provider.setCustomParameters({
    prompt: 'select_account',
  });
  return provider;
}

export interface GoogleSignInResult {
  idToken: string;
  accessToken: string | null;
  email: string;
  displayName: string;
}

/**
 * Triggers interactive Google Sign-In popup requesting userinfo + gmail.send + spreadsheets scopes.
 */
export async function signInWithGooglePopup(): Promise<GoogleSignInResult> {
  const provider = buildGoogleProvider();
  const result = await signInWithPopup(googleAuth, provider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  const idToken = await result.user.getIdToken(true);
  const accessToken = credential?.accessToken || null;
  const email = (result.user.email || '').trim().toLowerCase();
  const displayName = result.user.displayName || email.split('@')[0] || 'User';

  cachedGmailAccessToken = accessToken;
  cachedGoogleEmail = email || null;

  return {
    idToken,
    accessToken,
    email,
    displayName,
  };
}

/**
 * Acquires or refreshes the in-memory Gmail OAuth access token via interactive consent.
 */
export async function connectShopGmailToken(): Promise<{ accessToken: string; email: string }> {
  const res = await signInWithGooglePopup();
  if (!res.accessToken) {
    throw new Error('Google did not return a Gmail send access token. Please allow Gmail permissions.');
  }
  return {
    accessToken: res.accessToken,
    email: res.email,
  };
}

/**
 * Acquires or refreshes the in-memory Google Sheets OAuth access token via interactive consent.
 */
export async function connectGoogleSheetsToken(): Promise<{ accessToken: string; email: string }> {
  const res = await signInWithGooglePopup();
  if (!res.accessToken) {
    throw new Error('Google did not return a Google Sheets access token. Please allow spreadsheet permissions.');
  }
  return {
    accessToken: res.accessToken,
    email: res.email,
  };
}

/**
 * Returns the currently cached in-memory Google OAuth access token and connected email address.
 */
export function getInMemoryGmailSession(): { accessToken: string | null; email: string | null } {
  return {
    accessToken: cachedGmailAccessToken,
    email: cachedGoogleEmail,
  };
}

export function getInMemoryGoogleAccessToken(): string | null {
  return cachedGmailAccessToken;
}

/**
 * Clears an expired or revoked in-memory Google access token.
 */
export function clearInMemoryGmailToken(): void {
  cachedGmailAccessToken = null;
}

/**
 * Fully clears Google Auth session and in-memory tokens.
 */
export async function clearGoogleAuthSession(): Promise<void> {
  cachedGmailAccessToken = null;
  cachedGoogleEmail = null;
  try {
    await firebaseSignOut(googleAuth);
  } catch {
    // Ignore sign-out failures cleanly
  }
}
