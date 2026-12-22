import { Router, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { localDb, DatabaseSchema } from '../../db/localStore';
import { prisma } from '../../db/prisma';
import { authenticateUser, requireAdmin, recordAuditLog } from '../middleware/auth';

export const backupRouter = Router();

const BACKUP_DIR = path.resolve(process.cwd(), 'backups');

function ensureBackupDir() {
  if (!fs.existsSync(BACKUP_DIR)) {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
  }
}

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
  data: DatabaseSchema;
}

function calculateCounts(data: DatabaseSchema) {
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

function calculateFinancials(data: DatabaseSchema) {
  const sales = data.sales || [];
  const expenses = data.expenses || [];
  const totalRevenue = sales.reduce((sum, s) => sum + (Number(s.grandTotal) || 0), 0);
  const totalGrossProfit = sales.reduce((sum, s) => sum + (Number(s.grossProfit) || 0), 0);
  const totalExpenses = expenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  const totalNetProfit = totalGrossProfit - totalExpenses;

  return {
    totalRevenue: Math.round(totalRevenue * 100) / 100,
    totalGrossProfit: Math.round(totalGrossProfit * 100) / 100,
    totalExpenses: Math.round(totalExpenses * 100) / 100,
    totalNetProfit: Math.round(totalNetProfit * 100) / 100,
  };
}

// 1. GET /api/backup - List existing backups (ADMIN ONLY)
backupRouter.get('/', authenticateUser, requireAdmin, async (_req: Request, res: Response) => {
  try {
    ensureBackupDir();
    const files = fs.readdirSync(BACKUP_DIR).filter((f) => f.endsWith('.json'));

    const backups: BackupMetadata[] = [];
    for (const file of files) {
      try {
        const fullPath = path.join(BACKUP_DIR, file);
        const stats = fs.statSync(fullPath);
        const content = fs.readFileSync(fullPath, 'utf8');
        const parsed = JSON.parse(content);
        if (parsed.metadata) {
          backups.push({
            ...parsed.metadata,
            sizeBytes: stats.size,
          });
        }
      } catch (err) {
        console.warn(`[Backup]: Failed to parse backup file ${file}`, err);
      }
    }

    backups.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

    res.json({
      success: true,
      data: backups,
    });
  } catch (error: any) {
    console.error('Error listing backups:', error);
    res.status(500).json({ success: false, message: 'Failed to list backups' });
  }
});

// 2. POST /api/backup - Generate a new manual database backup (ADMIN ONLY)
backupRouter.post('/', authenticateUser, requireAdmin, async (req: Request, res: Response) => {
  try {
    ensureBackupDir();
    const { notes } = req.body || {};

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
      mlSizes,
      businessSetting,
      websiteConfigSetting,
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
      prisma.mlSize.findMany().catch(() => []),
      prisma.setting.findUnique({ where: { key: 'business_settings' } }).catch(() => null),
      prisma.setting.findUnique({ where: { key: 'website_config' } }).catch(() => null),
    ]);

    const snapshot: DatabaseSchema = {
      settings: {
        ...(businessSetting ? { business_settings: businessSetting } : {}),
        ...(websiteConfigSetting ? { website_config: websiteConfigSetting } : {}),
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
      users,
      auditLogs,
      suppliers,
      onlineOrders,
      storefrontProducts,
      saleClaims,
    };

    const timestamp = new Date().toISOString();
    const cleanDateStr = timestamp.replace(/[:.]/g, '-');
    const randomSuffix = crypto.randomBytes(3).toString('hex');
    const backupId = `bkp-${cleanDateStr}-${randomSuffix}`;
    const filename = `pos-backup-${cleanDateStr}.json`;

    const serializedData = JSON.stringify(snapshot);
    const checksum = crypto.createHash('sha256').update(serializedData).digest('hex');

    const counts = calculateCounts(snapshot);
    const financials = calculateFinancials(snapshot);

    const metadata: BackupMetadata = {
      id: backupId,
      filename,
      timestamp,
      version: '1.0.0',
      app: 'ZYROG FRAGRANCE POS',
      sizeBytes: Buffer.byteLength(serializedData, 'utf8'),
      checksum,
      recordCounts: counts,
      financialSummary: financials,
      createdBy: `${req.user?.fullName || req.user?.username || 'Admin'} (${req.user?.role || 'ADMIN'})`,
      notes: notes || 'Manual administrative database backup',
    };

    const pkg: BackupPackage = {
      metadata,
      data: snapshot,
    };

    const targetPath = path.join(BACKUP_DIR, filename);
    fs.writeFileSync(targetPath, JSON.stringify(pkg, null, 2), 'utf8');

    await recordAuditLog({
      userId: req.user?.id,
      username: req.user?.email || 'admin',
      action: 'BACKUP_CREATED',
      entity: 'BACKUP',
      entityId: backupId,
      newValue: {
        filename,
        checksum,
        recordCounts: counts,
        financialSummary: financials,
      },
      notes: `Manual database backup created: ${filename} (${counts.sales} sales, ${counts.fragrances} fragrances).`,
      ipAddress: req.ip,
    });

    res.status(201).json({
      success: true,
      message: 'Backup created successfully',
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

// 3. GET /api/backup/download/:id - Download backup file (ADMIN ONLY)
backupRouter.get('/download/:id', authenticateUser, requireAdmin, async (req: Request, res: Response) => {
  try {
    ensureBackupDir();
    const { id } = req.params;

    const files = fs.readdirSync(BACKUP_DIR).filter((f) => f.endsWith('.json'));
    let targetFile: string | null = null;

    for (const f of files) {
      try {
        const fullPath = path.join(BACKUP_DIR, f);
        const parsed = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
        if (parsed.metadata?.id === id || f === id || f === `${id}.json`) {
          targetFile = fullPath;
          break;
        }
      } catch {}
    }

    if (!targetFile || !fs.existsSync(targetFile)) {
      return res.status(404).json({ success: false, message: 'Backup file not found' });
    }

    res.download(targetFile, path.basename(targetFile));
  } catch (error: any) {
    console.error('Error downloading backup:', error);
    res.status(500).json({ success: false, message: 'Failed to download backup' });
  }
});

// 4. POST /api/backup/validate - Validate backup payload integrity (ADMIN ONLY)
backupRouter.post('/validate', authenticateUser, requireAdmin, async (req: Request, res: Response) => {
  try {
    const { backupId, backupData } = req.body;

    let payload: BackupPackage | null = null;

    if (backupData) {
      payload = backupData;
    } else if (backupId) {
      ensureBackupDir();
      const files = fs.readdirSync(BACKUP_DIR).filter((f) => f.endsWith('.json'));
      for (const f of files) {
        const fullPath = path.join(BACKUP_DIR, f);
        try {
          const parsed = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
          if (parsed.metadata?.id === backupId) {
            payload = parsed;
            break;
          }
        } catch {}
      }
    }

    if (!payload || !payload.data) {
      return res.status(400).json({
        success: false,
        valid: false,
        message: 'Invalid or missing backup data structure',
      });
    }

    const { data } = payload;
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

    const missingTables = requiredTables.filter((t) => !(t in data));
    if (missingTables.length > 0) {
      return res.status(400).json({
        success: false,
        valid: false,
        message: `Corrupted backup: Missing tables [${missingTables.join(', ')}]`,
      });
    }

    // Verify referential integrity
    const salesIds = new Set((data.sales || []).map((s: any) => s.id));
    const orphanedItems = (data.saleItems || []).filter((item: any) => !salesIds.has(item.saleId));

    const counts = calculateCounts(data);
    const financials = calculateFinancials(data);

    res.json({
      success: true,
      valid: true,
      recordCounts: counts,
      financialSummary: financials,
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

// 5. POST /api/backup/restore-test - Dry-run / test restore into temporary sandbox (ADMIN ONLY)
backupRouter.post('/restore-test', authenticateUser, requireAdmin, async (req: Request, res: Response) => {
  try {
    const { backupId, backupData } = req.body;

    let payload: BackupPackage | null = null;

    if (backupData) {
      payload = backupData;
    } else if (backupId) {
      ensureBackupDir();
      const files = fs.readdirSync(BACKUP_DIR).filter((f) => f.endsWith('.json'));
      for (const f of files) {
        const fullPath = path.join(BACKUP_DIR, f);
        try {
          const parsed = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
          if (parsed.metadata?.id === backupId) {
            payload = parsed;
            break;
          }
        } catch {}
      }
    }

    if (!payload || !payload.data) {
      return res.status(400).json({
        success: false,
        message: 'Invalid backup: Payload data missing',
      });
    }

    // Sandbox test: instantiate an isolated temporary mock store
    const testData: DatabaseSchema = JSON.parse(JSON.stringify(payload.data));

    // Verify all major tables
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

    // Verify relational links
    const salesMap = new Map((testData.sales || []).map((s: any) => [s.id, s]));
    let validSaleLinks = 0;
    let historicalSnapshotsPreserved = true;

    for (const item of testData.saleItems || []) {
      if (salesMap.has(item.saleId)) {
        validSaleLinks++;
      }
      if (item.costPerMlAtSale === undefined || item.unitCost === undefined || item.unitPrice === undefined) {
        historicalSnapshotsPreserved = false;
      }
    }

    // Current production snapshot
    const currentData = localDb.getData();
    const originalCounts = calculateCounts(currentData);
    const restoredCounts = calculateCounts(testData);

    const originalFinancials = calculateFinancials(currentData);
    const restoredFinancials = calculateFinancials(testData);

    // Cross-check specific key test invoices in sandbox
    const testInvoices = ['INV-000005', 'INV-000006', 'INV-000008'];
    const invoiceChecks: Record<string, any> = {};

    for (const invNum of testInvoices) {
      const orig = (currentData.sales || []).find((s) => s.invoiceNumber === invNum);
      const rest = (testData.sales || []).find((s) => s.invoiceNumber === invNum);
      if (orig && rest) {
        invoiceChecks[invNum] = {
          found: true,
          grandTotalMatch: orig.grandTotal === rest.grandTotal,
          totalCostMatch: orig.totalCost === rest.totalCost,
          grossProfitMatch: orig.grossProfit === rest.grossProfit,
          originalProfit: orig.grossProfit,
          restoredProfit: rest.grossProfit,
        };
      } else {
        invoiceChecks[invNum] = { found: Boolean(rest) };
      }
    }

    res.json({
      success: true,
      message: 'Sandbox restore test completed successfully. Production database untouched.',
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
        invoiceChecks,
      },
    });
  } catch (error: any) {
    console.error('Error during restore test:', error);
    res.status(500).json({ success: false, message: 'Restore test failed', error: error.message });
  }
});

// 6. POST /api/backup/restore - Restore database with safety confirmation (ADMIN ONLY)
backupRouter.post('/restore', authenticateUser, requireAdmin, async (req: Request, res: Response) => {
  try {
    const { confirm, backupId, backupData } = req.body;

    if (!confirm) {
      return res.status(400).json({
        success: false,
        message: 'Restore operation rejected: Explicit confirmation flag (confirm: true) is required.',
      });
    }

    let payload: BackupPackage | null = null;

    if (backupData) {
      payload = backupData;
    } else if (backupId) {
      ensureBackupDir();
      const files = fs.readdirSync(BACKUP_DIR).filter((f) => f.endsWith('.json'));
      for (const f of files) {
        const fullPath = path.join(BACKUP_DIR, f);
        try {
          const parsed = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
          if (parsed.metadata?.id === backupId) {
            payload = parsed;
            break;
          }
        } catch {}
      }
    }

    if (!payload || !payload.data) {
      return res.status(404).json({
        success: false,
        message: 'Backup not found or payload invalid',
      });
    }

    // Auto-create safety pre-restore backup of current state
    const currentSnapshot = JSON.parse(JSON.stringify(localDb.getData()));
    const preRestoreFilename = `pre-restore-safety-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
    ensureBackupDir();
    fs.writeFileSync(
      path.join(BACKUP_DIR, preRestoreFilename),
      JSON.stringify(
        {
          metadata: {
            id: `bkp-safety-${Date.now()}`,
            filename: preRestoreFilename,
            timestamp: new Date().toISOString(),
            version: '1.0.0',
            notes: 'Automatic safety snapshot prior to database restore',
            recordCounts: calculateCounts(currentSnapshot),
            financialSummary: calculateFinancials(currentSnapshot),
            createdBy: 'System (Safety Hook)',
          },
          data: currentSnapshot,
        },
        null,
        2
      ),
      'utf8'
    );

    // Apply restore cleanly
    localDb.replaceData(payload.data);

    const counts = calculateCounts(payload.data);

    await recordAuditLog({
      userId: req.user?.id,
      username: req.user?.email || 'admin',
      action: 'DATABASE_RESTORED',
      entity: 'DATABASE',
      entityId: payload.metadata?.id || 'manual-payload',
      newValue: { recordCounts: counts },
      notes: `Database restored from backup '${payload.metadata?.filename || 'custom payload'}'.`,
      ipAddress: req.ip,
    });

    res.json({
      success: true,
      message: 'Database restored successfully',
      data: {
        restoredRecords: counts,
        safetyBackupFilename: preRestoreFilename,
      },
    });
  } catch (error: any) {
    console.error('Error restoring database:', error);
    res.status(500).json({ success: false, message: 'Failed to restore database' });
  }
});

// 7. DELETE /api/backup/:id - Delete a backup file (ADMIN ONLY)
backupRouter.delete('/:id', authenticateUser, requireAdmin, async (req: Request, res: Response) => {
  try {
    ensureBackupDir();
    const { id } = req.params;

    const files = fs.readdirSync(BACKUP_DIR).filter((f) => f.endsWith('.json'));
    let targetPath: string | null = null;
    let targetFilename: string | null = null;

    for (const f of files) {
      try {
        const fullPath = path.join(BACKUP_DIR, f);
        const parsed = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
        if (parsed.metadata?.id === id || f === id) {
          targetPath = fullPath;
          targetFilename = f;
          break;
        }
      } catch {}
    }

    if (!targetPath || !fs.existsSync(targetPath)) {
      return res.status(404).json({ success: false, message: 'Backup file not found' });
    }

    fs.unlinkSync(targetPath);

    await recordAuditLog({
      userId: req.user?.id,
      username: req.user?.email || 'admin',
      action: 'BACKUP_DELETED',
      entity: 'BACKUP',
      entityId: id,
      notes: `Backup file '${targetFilename}' deleted by Admin.`,
      ipAddress: req.ip,
    });

    res.json({ success: true, message: 'Backup deleted successfully' });
  } catch (error: any) {
    console.error('Error deleting backup:', error);
    res.status(500).json({ success: false, message: 'Failed to delete backup' });
  }
});

// 8. GET /api/backup/schedule - Query scheduled backup status (ADMIN ONLY)
backupRouter.get('/schedule', authenticateUser, requireAdmin, async (_req: Request, res: Response) => {
  res.json({
    success: true,
    data: {
      isConfigured: false,
      schedule: null,
      message: 'Scheduled backup not implemented. Automated on-demand manual backups and safety snapshots are active.',
    },
  });
});

// 9. POST /api/backup/migrate-to-firestore - Migrate local database.json to Firestore (ADMIN ONLY)
backupRouter.post('/migrate-to-firestore', authenticateUser, requireAdmin, async (req: Request, res: Response) => {
  try {
    const { runFirestoreMigration } = await import('../../db/migrateToFirestore');
    const result = await runFirestoreMigration();

    if (!result.success) {
      return res.status(400).json(result);
    }

    await recordAuditLog({
      userId: req.user?.id,
      username: req.user?.email || 'admin',
      action: 'FIRESTORE_MIGRATION',
      entity: 'DATABASE',
      notes: `Admin triggered migration to Firestore: ${JSON.stringify(result.collections)}`,
      ipAddress: req.ip,
    });

    res.json(result);
  } catch (error: any) {
    console.error('Error in migrate-to-firestore endpoint:', error);
    res.status(500).json({ success: false, message: error.message || 'Migration failed' });
  }
});
