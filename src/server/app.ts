import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

dotenv.config();

import { prisma } from '../db/prisma';
import { seedDatabaseIfEmpty } from '../db/seed';
import {
  isFirestoreConfigured,
  isAdminSdkActive,
  activeProjectId,
  activeDatabaseId,
  runWithFirebaseToken,
} from './firebase';

import { authRouter } from './routes/auth';
import { fragrancesRouter } from './routes/fragrances';
import { customersRouter } from './routes/customers';
import { inventoryRouter } from './routes/inventory';
import { salesRouter } from './routes/sales';
import { purchasesRouter } from './routes/purchases';
import { expensesRouter } from './routes/expenses';
import { dashboardRouter } from './routes/dashboard';
import { settingsRouter } from './routes/settings';
import { backupRouter } from './routes/backup';
import { suppliersRouter } from './routes/suppliers';
import { onlineOrdersRouter } from './routes/onlineOrders';
import { storefrontRouter } from './routes/storefront';
import { seoRouter } from './routes/seo';
import { discountsRouter, reviewsRouter, restockRouter } from './routes/customerFeatures';

export const app = express();

// Trust proxy headers for accurate client IPs behind load balancers / Cloud Run / Vercel
app.set('trust proxy', 1);

function getAllowedOriginsSet(): Set<string> {
  const origins = new Set<string>();
  const envOrigins = String(process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  for (const o of envOrigins) origins.add(o);

  if (process.env.APP_URL) {
    origins.add(process.env.APP_URL.trim().replace(/\/+$/, ''));
  }
  if (process.env.SHARED_APP_URL) {
    origins.add(process.env.SHARED_APP_URL.trim().replace(/\/+$/, ''));
  }

  if (process.env.NODE_ENV !== 'production') {
    origins.add('http://localhost:3000');
    origins.add('http://127.0.0.1:3000');
  }
  return origins;
}

// 1. Strict Domain CORS Middleware + Request Parsers
app.use((req: Request, res: Response, next: NextFunction) => {
  const origin = req.headers.origin;
  if (!origin) {
    return next();
  }

  const normalizedOrigin = origin.replace(/\/+$/, '');
  const allowedOrigins = getAllowedOriginsSet();

  const forwardedHost = req.headers['x-forwarded-host'] || req.get('host');
  const hostVal = Array.isArray(forwardedHost) ? forwardedHost[0] : forwardedHost;
  const protoHeader = req.headers['x-forwarded-proto'];
  const proto = typeof protoHeader === 'string' ? protoHeader.split(',')[0].trim() : req.protocol;
  const sameOriginCandidate = hostVal ? `${proto}://${hostVal}`.replace(/\/+$/, '') : '';
  const isSameHost =
    sameOriginCandidate === normalizedOrigin ||
    (hostVal && normalizedOrigin === `https://${hostVal}`) ||
    (hostVal && normalizedOrigin === `http://${hostVal}`);

  if (isSameHost || allowedOrigins.has(normalizedOrigin)) {
    return cors({
      origin: origin,
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Firebase-Id-Token'],
    })(req, res, next);
  }

  return res.status(403).json({
    success: false,
    code: 'CORS_ORIGIN_NOT_ALLOWED',
    message: 'Cross-origin request blocked by ZYROG domain security policy.',
  });
});

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

// Bind caller's verified Firebase ID token into AsyncLocalStorage for Cloud Firestore REST requests
app.use('/api', (req: Request, _res: Response, next: NextFunction) => {
  const rawHeader = req.headers['x-firebase-id-token'];
  const fbToken = Array.isArray(rawHeader) ? rawHeader[0] : rawHeader;
  return runWithFirebaseToken(fbToken, () => next());
});

// Connect and sync database if empty
prisma.$connect()
  .then(() => seedDatabaseIfEmpty())
  .catch((e: any) => console.warn('[DB Init Notice]:', e));

// 2. Search Console, Dynamic Sitemaps & Robots (mounted ahead of SPA static handler)
app.use('/', seoRouter);

// 3. Health check endpoint
app.get('/api/health', async (_req: Request, res: Response) => {
  res.json({
    success: isFirestoreConfigured,
    status: isFirestoreConfigured ? 'healthy' : 'unhealthy',
    database: isFirestoreConfigured ? 'firestore' : 'disconnected',
    firestoreActive: isFirestoreConfigured,
    adminSdk: isAdminSdkActive,
    projectId: activeProjectId,
    databaseId: activeDatabaseId,
    timestamp: new Date().toISOString(),
    message: isFirestoreConfigured
      ? 'Firebase Cloud Firestore is active as the sole persistent database.'
      : 'Firebase Firestore credentials not configured.',
  });
});

// 4. API Routes
app.use('/api/auth', authRouter);
app.use('/api/fragrances', fragrancesRouter);
app.use('/api/customers', customersRouter);
app.use('/api/inventory', inventoryRouter);
app.use('/api/sales', salesRouter);
app.use('/api/purchases', purchasesRouter);
app.use('/api/suppliers', suppliersRouter);
app.use('/api/online-orders', onlineOrdersRouter);
app.use('/api/storefront', storefrontRouter);
app.use('/api/expenses', expensesRouter);
app.use('/api/dashboard', dashboardRouter);
app.use('/api/settings', settingsRouter);
app.use('/api/backup', backupRouter);
app.use('/api/discounts', discountsRouter);
app.use('/api/reviews', reviewsRouter);
app.use('/api/restock-alerts', restockRouter);

// 5. API 404 Catch-All Handler (JSON for unmatched /api routes)
app.all(['/api', '/api/*'], (req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    code: 'API_ENDPOINT_NOT_FOUND',
    message: `API endpoint not found: ${req.method} ${req.originalUrl}`,
  });
});

// 6. Express Global Error Handling Middleware
app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  console.error('[API Server Error]:', err);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal Server Error',
  });
});

export default app;
