import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

dotenv.config();

import { prisma } from '../db/prisma';
import { seedDatabaseIfEmpty } from '../db/seed';
import { isFirestoreConfigured } from './firebase';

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

export const app = express();

// 1. Request Parsers & CORS
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Connect and sync database if empty
prisma.$connect()
  .then(() => seedDatabaseIfEmpty())
  .catch((e: any) => console.warn('[DB Init Notice]:', e));

// 2. Health check endpoint
app.get('/api/health', async (_req: Request, res: Response) => {
  res.json({
    success: isFirestoreConfigured,
    status: isFirestoreConfigured ? 'healthy' : 'unhealthy',
    database: isFirestoreConfigured ? 'firestore' : 'disconnected',
    firestoreActive: isFirestoreConfigured,
    timestamp: new Date().toISOString(),
    message: isFirestoreConfigured
      ? 'Firebase Firestore is active as the sole persistent database.'
      : 'Firebase Firestore credentials not configured. Please set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY in your server environment.',
  });
});

// 3. API Routes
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

// 4. API 404 Catch-All Handler (JSON for unmatched /api routes)
app.all(['/api', '/api/*'], (req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    code: 'API_ENDPOINT_NOT_FOUND',
    message: `API endpoint not found: ${req.method} ${req.originalUrl}`,
  });
});

// 5. Express Global Error Handling Middleware
app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  console.error('[API Server Error]:', err);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal Server Error',
  });
});

export default app;
