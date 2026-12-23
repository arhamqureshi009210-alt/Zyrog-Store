/**
 * Centralized API Client
 * Single source of truth for all network requests to backend Express + PostgreSQL
 */

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  message?: string;
  code?: string;
}

const API_BASE = (import.meta.env?.VITE_API_URL || '/api').replace(/\/$/, '');
const TOKEN_KEY = 'fragrance_pos_jwt_token';

let currentToken: string | null = null;

export function isValidTokenString(token: unknown): token is string {
  if (typeof token !== 'string') return false;
  const trimmed = token.trim();
  if (!trimmed || trimmed === 'undefined' || trimmed === 'null') return false;
  const parts = trimmed.split('.');
  return parts.length === 3 && parts.every((p) => p.length > 0);
}

// Initialize and sanitize token on module load
if (typeof window !== 'undefined') {
  const local = localStorage.getItem(TOKEN_KEY);
  const session = sessionStorage.getItem(TOKEN_KEY);
  const candidate = local || session;
  if (isValidTokenString(candidate)) {
    currentToken = candidate.trim();
  } else {
    currentToken = null;
    if (local || session) {
      localStorage.removeItem(TOKEN_KEY);
      sessionStorage.removeItem(TOKEN_KEY);
    }
  }
}

export function setAuthToken(token: string | null, remember = true) {
  if (isValidTokenString(token)) {
    currentToken = token.trim();
    if (typeof window !== 'undefined') {
      if (remember) {
        localStorage.setItem(TOKEN_KEY, currentToken);
        sessionStorage.removeItem(TOKEN_KEY);
      } else {
        sessionStorage.setItem(TOKEN_KEY, currentToken);
        localStorage.removeItem(TOKEN_KEY);
      }
    }
  } else {
    currentToken = null;
    if (typeof window !== 'undefined') {
      localStorage.removeItem(TOKEN_KEY);
      sessionStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem('token');
      localStorage.removeItem('jwt_token');
      sessionStorage.removeItem('token');
      sessionStorage.removeItem('jwt_token');
    }
  }
}

export function getAuthToken(): string | null {
  if (typeof window !== 'undefined') {
    const local = localStorage.getItem(TOKEN_KEY);
    const session = sessionStorage.getItem(TOKEN_KEY);
    const candidate = local || session;
    if (isValidTokenString(candidate)) {
      currentToken = candidate.trim();
    } else {
      currentToken = null;
      if (local || session) {
        localStorage.removeItem(TOKEN_KEY);
        sessionStorage.removeItem(TOKEN_KEY);
      }
    }
  } else if (!isValidTokenString(currentToken)) {
    currentToken = null;
  }
  return currentToken;
}

export class DatabaseDisconnectedError extends Error {
  code = 'DATABASE_DISCONNECTED';
  constructor(message: string) {
    super(message);
    this.name = 'DatabaseDisconnectedError';
  }
}

export class ForbiddenError extends Error {
  code = 'FORBIDDEN';
  constructor(message: string) {
    super(message);
    this.name = 'ForbiddenError';
  }
}

export class NetworkOfflineError extends Error {
  code = 'NETWORK_OFFLINE';
  constructor(message: string = 'Network connection offline or server unreachable.') {
    super(message);
    this.name = 'NetworkOfflineError';
  }
}

export async function apiClient<T = any>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  // Normalize endpoint to prevent double '/api' prefix or double slashes
  let cleanEndpoint = endpoint.trim();
  if (cleanEndpoint.startsWith('/api/')) {
    cleanEndpoint = cleanEndpoint.substring(4);
  } else if (cleanEndpoint === '/api') {
    cleanEndpoint = '';
  }
  if (!cleanEndpoint.startsWith('/')) {
    cleanEndpoint = `/${cleanEndpoint}`;
  }

  const url = endpoint.startsWith('http://') || endpoint.startsWith('https://')
    ? endpoint
    : `${API_BASE}${cleanEndpoint}`;

  const defaultHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };

  const validToken = getAuthToken();
  if (validToken) {
    defaultHeaders['Authorization'] = `Bearer ${validToken}`;
  }

  const config: RequestInit = {
    credentials: 'same-origin',
    cache: 'no-store',
    ...options,
    headers: {
      ...defaultHeaders,
      ...options.headers,
    },
  };

  const isGet = !options.method || options.method.toUpperCase() === 'GET';

  let res: Response;
  try {
    res = await fetch(url, config);
  } catch (netErr: any) {
    // If it's a GET request and network momentarily dropped (e.g. server restarting), retry once after a short pause
    if (isGet && typeof window !== 'undefined' && navigator.onLine) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      try {
        res = await fetch(url, config);
      } catch (retryErr: any) {
        console.warn(`[Network/Offline]: ${cleanEndpoint} unreachable. Switching to offline cache.`);
        throw new NetworkOfflineError(`Cannot reach ${cleanEndpoint} (offline mode).`);
      }
    } else {
      console.warn(`[Network/Offline]: ${cleanEndpoint} offline. Switching to offline cache.`);
      throw new NetworkOfflineError(`Network offline for ${cleanEndpoint}.`);
    }
  }

  try {
    let result: any = null;

    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      try {
        result = await res.json();
      } catch {
        throw new Error(`Invalid JSON received from server (status ${res.status})`);
      }
    } else {
      const text = await res.text();
      if (!res.ok) {
        throw new Error(`Server returned error status ${res.status}`);
      }
      try {
        result = JSON.parse(text);
      } catch {
        throw new Error(`Server returned HTML instead of JSON (${res.status})`);
      }
    }

    if (res.status === 503 || result?.code === 'DATABASE_DISCONNECTED' || result?.database === 'disconnected') {
      throw new DatabaseDisconnectedError(
        result?.message || 'PostgreSQL database connection is currently unavailable.'
      );
    }

    if (res.status === 403 || result?.code === 'FORBIDDEN') {
      throw new ForbiddenError(result?.message || 'Access Denied: Insufficient permissions.');
    }

    if (res.status === 401) {
      setAuthToken(null);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('auth:unauthorized'));
      }
      throw new Error(result?.message || 'Session has expired or token is invalid. Please log in again.');
    }

    if (!res.ok || result?.success === false) {
      throw new Error(result?.message || `Request failed with status ${res.status}`);
    }

    return (result?.data !== undefined ? result.data : (result as unknown as T));
  } catch (error: any) {
    if (
      error instanceof DatabaseDisconnectedError || 
      error instanceof ForbiddenError || 
      error instanceof NetworkOfflineError
    ) {
      throw error;
    }
    if (cleanEndpoint === '/auth/me') {
      console.warn(`[Auth Check]:`, error.message);
    } else {
      console.error(`[API Error] ${options.method || 'GET'} ${url}:`, error.message);
    }
    throw error;
  }
}
