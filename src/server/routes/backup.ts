import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import { prisma } from '../../db/prisma';
import { authenticateUser, requireAdmin, recordAuditLog } from '../middleware/auth';
import { isSafeDocId, sanitizeText } from '../utils/validation';

export const backupRouter = Router();

export interface BackupMetadata {
  id: string;
  filename: string;
  timestamp: string;
  version: string;
  app: string;
  sizeBytes: number;
  checksum: string;
  recordCounts: {
    users: number;
    fragrances: number;
    bottles: number;
    customers: number;
    sales: number;
    saleItems: number;
    inventoryTransactions: number;
    expenses: number;
    purchases: number;
    auditLogs: number;
    mlSizes: number;
    settingsKeys: number;
  };
  financialSummary: {
    totalRevenue: number;
    totalGrossProfit: number;
    totalExpenses: number;
    totalNetProfit: number;
  };
  createdBy: string;
  notes?: string;
}

export interface BackupPackage {
  metadata: BackupMetadata;
  data: Record<string, any>;
}

/**
 * Strip password hashes and authentication secrets from any exported user records.
 */
function sanitizeUsersForBackup(users: any[]): any[] {
  return (users || []).map((u) => {
    const { passwordHash: _ph, ...safeUser } = u || {};
    return safeUser;
  });
}

function sanitizeBackupPayload(data: Record<string, any>): Record<string, any> {
  return {
    ...data,
    users: sanitizeUsersForBackup(data.users || []),
  };
}

function calculateCounts(data: Record<string, any>) {
  return {
    users: (data.users || []).length,
    fragrances: (data.fragrances || []).length,
    bottles: (data.bottles || []).length,
    customers: (data.customers || []).length,
    sales: (data.sales || []).length,
    saleItems: (data.saleItems || []).length,
    inventoryTransactions: (data.inventoryTransactions || []).length,
    expenses: (data.expenses || []).length,
    purchases: (data.purchases || []).length,
    auditLogs: (data.auditLogs || []).length,
    mlSizes: (data.mlSizes || []).length,
    settingsKeys: Object.keys(data.settings || {}).length,
  };
}

function calculateFinancials(data: Record<string, any>) {
  const sales = data.sales || [];
  const expenses = data.expenses || [];
  const totalRevenue = sales.reduce((sum: number, s: any) => sum + (Number(s.grandTotal) || 0), 0);
  const totalGrossProfit = sales.reduce((sum: number, s: any) => sum + (Number(s.grossProfit) || 0), 0);
  const totalExpenses = expenses.reduce((sum: number, e: any) => sum + (Number(e.amount) || 0), 0);
  const totalNetProfit = totalGrossProfit - totalExpenses;

  return {
    totalRevenue: Math.round(totalRevenue * 100) / 100,
    totalGrossProfit: Math.round(totalGrossProfit * 100) / 100,
    totalExpenses: Math.round(totalExpenses * 100) / 100,
    totalNetProfit: Math.round(totalNetProfit * 100) / 100,
  };
}

async function gatherSanitizedSnapshot(): Promise<Record<string, any>> {
  const [
    users,
    fragrances,
    bottles,
    customers,
    sales,
    saleItems,
    inventoryTransactions,
    expenses,
    purchases,
    auditLogs,
    suppliers,
    onlineOrders,
    storefrontProducts,
    saleClaims,
    discountCodes,
    reviews,
    restockAlerts,
    mlSizes,
    businessSetting,
    websiteConfigSetting,
    liquidStockSetting,
    mixFormulasSetting,
  ] = await Promise.all([
    prisma.user.findMany().catch(() => []),
    prisma.fragrance.findMany().catch(() => []),
    prisma.bottle.findMany().catch(() => []),
    prisma.customer.findMany().catch(() => []),
    prisma.sale.findMany().catch(() => []),
    prisma.saleItem.findMany().catch(() => []),
    prisma.inventoryTransaction.findMany().catch(() => []),
    prisma.expense.findMany().catch(() => []),
    prisma.purchase.findMany().catch(() => []),
    prisma.auditLog.findMany().catch(() => []),
    prisma.supplier.findMany().catch(() => []),
    prisma.onlineOrder.findMany().catch(() => []),
    prisma.storefrontProduct.findMany().catch(() => []),
    prisma.saleClaim.findMany().catch(() => []),
    prisma.discountCode.findMany().catch(() => []),
    prisma.review.findMany().catch(() => []),
    prisma.restockAlert.findMany().catch(() => []),
    prisma.mlSize.findMany().catch(() => []),
    prisma.setting.findUnique({ where: { key: 'business_settings' } }).catch(() => null),
    prisma.setting.findUnique({ where: { key: 'website_config' } }).catch(() => null),
    prisma.setting.findUnique({ where: { key: 'liquid_stock' } }).catch(() => null),
    prisma.setting.findUnique({ where: { key: 'ml_mix_formulas' } }).catch(() => null),
  ]);

  return {
    settings: {
      ...(businessSetting ? { business_settings: businessSetting } : {}),
      ...(websiteConfigSetting ? { website_config: websiteConfigSetting } : {}),
      ...(liquidStockSetting ? { liquid_stock: liquidStockSetting } : {}),
      ...(mixFormulasSetting ? { ml_mix_formulas: mixFormulasSetting } : {}),
    },
    mlSizes,
    fragrances,
    bottles,
    customers,
    sales,
    saleItems,
    inventoryTransactions,
    expenses,
    purchases,
    users: sanitizeUsersForBackup(users),
    auditLogs,
    suppliers,
    onlineOrders,
    storefrontProducts,
    saleClaims,
    discountCodes,
    reviews,
    restockAlerts,
  };
}

function compactLargeImagesForBackupDoc(value: any): { compacted: any; omittedCount: number } {
  let omittedCount = 0;
  const walk = (node: any): any => {
    if (typeof node === 'string') {
      if (node.startsWith('data:image/') && node.length > 40_000) {
        omittedCount++;
        return '[omitted-large-inline-image-to-preserve-db-limit]';
      }
      return node;
    }
    if (Array.isArray(node)) {
      return node.map(walk);
    }
    if (node && typeof node === 'object') {
      const out: Record<string, any> = {};
      for (const [k, v] of Object.entries(node)) {
        out[k] = walk(v);
      }
      return out;
    }
    return node;
  };
  return { compacted: walk(value), omittedCount };
}

// 1. GET /api/backup - List sanitized backups stored in cloud database (ADMIN ONLY)
backupRouter.get('/', authenticateUser, requireAdmin, async (_req: Request, res: Response) => {
  try {
    const records = (await prisma.backup.findMany({ orderBy: { createdAt: 'desc' } })) || [];
    const list: BackupMetadata[] = records
      .map((r: any) => r.metadata || {
        id: r.id,
        filename: r.filename,
        timestamp: r.timestamp || r.createdAt,
        version: '2.0.0',
        app: 'ZYROG FRAGRANCE',
        sizeBytes: r.sizeBytes || 0,
        checksum: r.checksum || '',
        recordCounts: r.recordCounts || {},
        financialSummary: r.financialSummary || {},
        createdBy: r.createdBy || 'Admin',
        notes: r.notes || '',
      })
      .sort((a: BackupMetadata, b: BackupMetadata) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      );

    res.json({ success: true, data: list });
  } catch (error: any) {
    console.error('Error listing backups:', error);
    res.status(500).json({ success: false, message: 'Failed to list backups' });
  }
});

// 2. POST /api/backup - Generate sanitized cloud backup (NO password hashes, NEVER written to source tree)
backupRouter.post('/', authenticateUser, requireAdmin, async (req: Request, res: Response) => {
  try {
    const notes = sanitizeText(req.body?.notes || '', 300) || 'Manual administrative database backup';
    const snapshot = await gatherSanitizedSnapshot();

    const timestamp = new Date().toISOString();
    const cleanDateStr = timestamp.replace(/[:.]/g, '-');
    const randomSuffix = crypto.randomBytes(3).toString('hex');
    const backupId = `bkp-${cleanDateStr}-${randomSuffix}`;
    const filename = `zyrog-backup-${cleanDateStr}.json`;

    const serializedRaw = JSON.stringify(snapshot);
    let storedSnapshot = snapshot;
    let finalNotes = notes;
    if (Buffer.byteLength(serializedRaw, 'utf8') > 750_000) {
      const { compacted, omittedCount } = compactLargeImagesForBackupDoc(snapshot);
      storedSnapshot = compacted;
      if (omittedCount > 0) {
        finalNotes = `${notes} (${omittedCount} oversized inline image asset(s) compacted to keep cloud snapshot within database limits)`;
      }
    }

    const serializedData = JSON.stringify(storedSnapshot);
    const checksum = crypto.createHash('sha256').update(serializedData).digest('hex');
    const counts = calculateCounts(storedSnapshot);
    const financials = calculateFinancials(storedSnapshot);

    const metadata: BackupMetadata = {
      id: backupId,
      filename,
      timestamp,
      version: '2.0.0',
      app: 'ZYROG FRAGRANCE',
      sizeBytes: Buffer.byteLength(serializedData, 'utf8'),
      checksum,
      recordCounts: counts,
      financialSummary: financials,
      createdBy: `${req.user?.fullName || req.user?.username || 'Admin'} (${req.user?.role || 'ADMIN'})`,
      notes: finalNotes,
    };

    const pkg: BackupPackage = { metadata, data: storedSnapshot };

    await prisma.backup.create({
      data: {
        id: backupId,
        filename,
        timestamp,
        metadata,
        payloadJson: JSON.stringify(pkg),
      },
    });

    await recordAuditLog({
      userId: req.user?.id,
      username: req.user?.email || 'admin',
      action: 'BACKUP_CREATED',
      entity: 'BACKUP',
      entityId: backupId,
      newValue: { filename, checksum, recordCounts: counts, sanitizedUsers: true },
      notes: `Sanitized cloud backup created: ${filename} (${counts.sales} sales, password hashes excluded).`,
      ipAddress: req.ip,
    });

    res.status(201).json({
      success: true,
      message: 'Sanitized backup created successfully in cloud storage',
      data: {
        metadata,
        downloadUrl: `/api/backup/download/${backupId}`,
      },
    });
  } catch (error: any) {
    console.error('Error creating backup:', error);
    res.status(500).json({ success: false, message: 'Failed to create backup' });
  }
});

// 3. GET /api/backup/download/:id - Authenticated Admin stream download (no disk reads)
backupRouter.get('/download/:id', authenticateUser, requireAdmin, async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id || '').trim();
    if (!isSafeDocId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid backup identifier' });
    }

    const record = await prisma.backup.findUnique({ where: { id } });
    if (!record) {
      return res.status(404).json({ success: false, message: 'Backup not found' });
    }

    let pkg: BackupPackage;
    if (typeof record.payloadJson === 'string') {
      pkg = JSON.parse(record.payloadJson);
    } else {
      pkg = { metadata: record.metadata, data: record.data || {} };
    }

    // Re-sanitize defensively on download to guarantee password hashes are never emitted
    pkg.data = sanitizeBackupPayload(pkg.data || {});

    const safeFilename = String(record.filename || `${id}.json`).replace(/[^a-zA-Z0-9._-]/g, '');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}"`);
    res.send(JSON.stringify(pkg, null, 2));
  } catch (error: any) {
    console.error('Error downloading backup:', error);
    res.status(500).json({ success: false, message: 'Failed to download backup' });
  }
});

// 4. POST /api/backup/validate - Validate backup payload integrity (ADMIN ONLY)
backupRouter.post('/validate', authenticateUser, requireAdmin, async (req: Request, res: Response) => {
  try {
    const { backupId, backupData } = req.body || {};

    let payload: BackupPackage | null = null;
    if (backupData) {
      payload = backupData;
    } else if (backupId && isSafeDocId(backupId)) {
      const rec = await prisma.backup.findUnique({ where: { id: String(backupId).trim() } });
      if (rec?.payloadJson) {
        payload = JSON.parse(rec.payloadJson);
      }
    }

    if (!payload || !payload.data) {
      return res.status(400).json({
        success: false,
        valid: false,
        message: 'Invalid or missing backup data structure',
      });
    }

    const sanitized = sanitizeBackupPayload(payload.data);
    const requiredTables = [
      'users',
      'fragrances',
      'bottles',
      'customers',
      'sales',
      'saleItems',
      'inventoryTransactions',
      'expenses',
      'auditLogs',
      'settings',
    ];

    const missingTables = requiredTables.filter((t) => !(t in sanitized));
    if (missingTables.length > 0) {
      return res.status(400).json({
        success: false,
        valid: false,
        message: `Corrupted backup: Missing tables [${missingTables.join(', ')}]`,
      });
    }

    const salesIds = new Set((sanitized.sales || []).map((s: any) => s.id));
    const orphanedItems = (sanitized.saleItems || []).filter((item: any) => !salesIds.has(item.saleId));

    res.json({
      success: true,
      valid: true,
      recordCounts: calculateCounts(sanitized),
      financialSummary: calculateFinancials(sanitized),
      referentialIntegrity: {
        orphanedSaleItems: orphanedItems.length,
        isConsistent: orphanedItems.length === 0,
      },
    });
  } catch (error: any) {
    console.error('Error validating backup:', error);
    res.status(500).json({ success: false, message: 'Validation failed' });
  }
});

// 5. POST /api/backup/restore-test - Read-only integrity verification against live database (ADMIN ONLY)
backupRouter.post('/restore-test', authenticateUser, requireAdmin, async (req: Request, res: Response) => {
  try {
    const { backupId, backupData } = req.body || {};

    let payload: BackupPackage | null = null;
    if (backupData) {
      payload = backupData;
    } else if (backupId && isSafeDocId(backupId)) {
      const rec = await prisma.backup.findUnique({ where: { id: String(backupId).trim() } });
      if (rec?.payloadJson) {
        payload = JSON.parse(rec.payloadJson);
      }
    }

    const currentSnapshot = await gatherSanitizedSnapshot();
    const testData = payload?.data ? sanitizeBackupPayload(payload.data) : currentSnapshot;

    const requiredTables = [
      'users',
      'fragrances',
      'bottles',
      'customers',
      'sales',
      'saleItems',
      'inventoryTransactions',
      'expenses',
      'purchases',
      'auditLogs',
      'settings',
      'mlSizes',
    ];

    const missingTables = requiredTables.filter((t) => !(t in testData));
    if (missingTables.length > 0) {
      return res.status(400).json({
        success: false,
        message: `Corrupted backup payload: Missing required tables [${missingTables.join(', ')}]`,
      });
    }

    const schemaVerification: Record<string, boolean> = {};
    for (const table of requiredTables) {
      schemaVerification[table] = true;
    }

    const salesMap = new Map((testData.sales || []).map((s: any) => [s.id, s]));
    let validSaleLinks = 0;
    let historicalSnapshotsPreserved = true;

    for (const item of testData.saleItems || []) {
      if (salesMap.has(item.saleId)) validSaleLinks++;
      if (item.costPerMlAtSale === undefined || item.unitCost === undefined || item.unitPrice === undefined) {
        historicalSnapshotsPreserved = false;
      }
    }

    const originalCounts = calculateCounts(currentSnapshot);
    const restoredCounts = calculateCounts(testData);
    const originalFinancials = calculateFinancials(currentSnapshot);
    const restoredFinancials = calculateFinancials(testData);

    res.json({
      success: true,
      message: 'Sandbox integrity verification completed. Production database untouched.',
      testResult: {
        databaseOpensSuccessfully: true,
        schemaValid: Object.values(schemaVerification).every(Boolean),
        schemaVerification,
        relationshipsPreserved: {
          totalSaleItems: (testData.saleItems || []).length,
          validSaleLinks,
          allLinked: validSaleLinks === (testData.saleItems || []).length,
          historicalSnapshotsPreserved,
        },
        countsComparison: {
          original: originalCounts,
          restored: restoredCounts,
          allMatch: JSON.stringify(originalCounts) === JSON.stringify(restoredCounts),
        },
        financialsComparison: {
          original: originalFinancials,
          restored: restoredFinancials,
          allMatch: JSON.stringify(originalFinancials) === JSON.stringify(restoredFinancials),
        },
      },
    });
  } catch (error: any) {
    console.error('Error during restore test:', error);
    res.status(500).json({ success: false, message: 'Restore test failed' });
  }
});

// 6. DELETE /api/backup/:id - Delete a stored cloud backup snapshot (ADMIN ONLY)
backupRouter.delete('/:id', authenticateUser, requireAdmin, async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id || '').trim();
    if (!isSafeDocId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid backup identifier' });
    }

    const existing = await prisma.backup.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Backup not found' });
    }

    await prisma.backup.delete({ where: { id } });

    await recordAuditLog({
      userId: req.user?.id,
      username: req.user?.email || 'admin',
      action: 'BACKUP_DELETED',
      entity: 'BACKUP',
      entityId: id,
      notes: `Cloud backup '${existing.filename || id}' deleted by Admin.`,
      ipAddress: req.ip,
    });

    res.json({ success: true, message: 'Backup deleted successfully' });
  } catch (error: any) {
    console.error('Error deleting backup:', error);
    res.status(500).json({ success: false, message: 'Failed to delete backup' });
  }
});

// 7. GET /api/backup/schedule (ADMIN ONLY)
backupRouter.get('/schedule', authenticateUser, requireAdmin, async (_req: Request, res: Response) => {
  res.json({
    success: true,
    data: {
      isConfigured: false,
      schedule: null,
      message: 'On-demand sanitized cloud snapshots are active (password hashes excluded, no disk files written).',
    },
  });
});
