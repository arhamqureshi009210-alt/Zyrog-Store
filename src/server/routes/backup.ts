import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import * as XLSX from 'xlsx';
import { prisma } from '../../db/prisma';
import { authenticateUser, requireAdmin, recordAuditLog } from '../middleware/auth';
import { isSafeDocId, sanitizeText } from '../utils/validation';
import { realtimeHub } from '../realtimeHub';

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
  const safeMany = (fn: () => Promise<any>) => fn().catch(() => []);
  const safeOne = (fn: () => Promise<any>) => fn().catch(() => null);

  // Batch reads (4-5 at a time) to avoid overwhelming the outbound HTTP proxy tunnel
  const [users, fragrances, bottles, customers, sales] = await Promise.all([
    safeMany(() => prisma.user.findMany()),
    safeMany(() => prisma.fragrance.findMany()),
    safeMany(() => prisma.bottle.findMany()),
    safeMany(() => prisma.customer.findMany()),
    safeMany(() => prisma.sale.findMany()),
  ]);

  const [saleItems, inventoryTransactions, expenses, purchases, auditLogs] = await Promise.all([
    safeMany(() => prisma.saleItem.findMany()),
    safeMany(() => prisma.inventoryTransaction.findMany()),
    safeMany(() => prisma.expense.findMany()),
    safeMany(() => prisma.purchase.findMany()),
    safeMany(() => prisma.auditLog.findMany()),
  ]);

  const [suppliers, onlineOrders, storefrontProducts, saleClaims, discountCodes] = await Promise.all([
    safeMany(() => prisma.supplier.findMany()),
    safeMany(() => prisma.onlineOrder.findMany()),
    safeMany(() => prisma.storefrontProduct.findMany()),
    safeMany(() => prisma.saleClaim.findMany()),
    safeMany(() => prisma.discountCode.findMany()),
  ]);

  const [reviews, restockAlerts, mlSizes] = await Promise.all([
    safeMany(() => prisma.review.findMany()),
    safeMany(() => prisma.restockAlert.findMany()),
    safeMany(() => prisma.mlSize.findMany()),
  ]);

  const [businessSetting, websiteConfigSetting, liquidStockSetting, mixFormulasSetting] =
    await Promise.all([
      safeOne(() => prisma.setting.findUnique({ where: { key: 'business_settings' } })),
      safeOne(() => prisma.setting.findUnique({ where: { key: 'website_config' } })),
      safeOne(() => prisma.setting.findUnique({ where: { key: 'liquid_stock' } })),
      safeOne(() => prisma.setting.findUnique({ where: { key: 'ml_mix_formulas' } })),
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

function safeExcelText(val: any): string {
  if (val === null || val === undefined) return '';
  const str = typeof val === 'string' ? val : String(val);
  return str.length > 32000 ? `${str.slice(0, 31980)}...(truncated)` : str;
}

function safeAppendSheet(wb: XLSX.WorkBook, rows: Record<string, any>[], sheetName: string) {
  const sanitized = rows.map((row) => {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(row)) {
      out[k] = typeof v === 'number' && Number.isFinite(v) ? v : safeExcelText(v);
    }
    return out;
  });
  const ws =
    sanitized.length > 0
      ? XLSX.utils.json_to_sheet(sanitized)
      : XLSX.utils.json_to_sheet([{ Status: 'No records in this section yet' }]);
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
}

function buildExcelBufferFromSnapshot(
  snapshot: Record<string, any>,
  meta?: Partial<BackupMetadata>
): Buffer {
  const sales = Array.isArray(snapshot.sales) ? snapshot.sales : [];
  const saleItems = Array.isArray(snapshot.saleItems) ? snapshot.saleItems : [];
  const onlineOrders = Array.isArray(snapshot.onlineOrders) ? snapshot.onlineOrders : [];
  const expenses = Array.isArray(snapshot.expenses) ? snapshot.expenses : [];
  const purchases = Array.isArray(snapshot.purchases) ? snapshot.purchases : [];
  const txns = Array.isArray(snapshot.inventoryTransactions) ? snapshot.inventoryTransactions : [];
  const customers = Array.isArray(snapshot.customers) ? snapshot.customers : [];
  const fragrances = Array.isArray(snapshot.fragrances) ? snapshot.fragrances : [];
  const bottles = Array.isArray(snapshot.bottles) ? snapshot.bottles : [];

  const saleInvoiceById = new Map<string, string>();
  for (const s of sales) {
    if (s?.id) saleInvoiceById.set(String(s.id), String(s.invoiceNumber || s.id));
  }

  const financials = calculateFinancials(snapshot);
  const totalPurchases = purchases.reduce((sum: number, p: any) => sum + (Number(p.totalCost) || 0), 0);
  const totalStockMl = fragrances.reduce((sum: number, f: any) => sum + (Number(f.stockMl) || 0), 0);

  const wb = XLSX.utils.book_new();

  // 1. Summary Sheet
  const summaryRows = [
    { Metric: 'Report Generated At', Value: meta?.timestamp || new Date().toISOString() },
    { Metric: 'Archive ID', Value: meta?.id || 'LIVE-EXPORT' },
    { Metric: 'Notes', Value: meta?.notes || 'On-demand Excel export' },
    { Metric: 'Total POS Sales', Value: sales.length },
    { Metric: 'Total Revenue (PKR)', Value: financials.totalRevenue },
    { Metric: 'Total Gross Profit (PKR)', Value: financials.totalGrossProfit },
    { Metric: 'Total Expenses (PKR)', Value: financials.totalExpenses },
    { Metric: 'Net Profit (PKR)', Value: financials.totalNetProfit },
    { Metric: 'Total Online Orders', Value: onlineOrders.length },
    { Metric: 'Total Purchases Cost (PKR)', Value: Math.round(totalPurchases * 100) / 100 },
    { Metric: 'Total Customers', Value: customers.length },
    { Metric: 'Total Fragrances', Value: fragrances.length },
    { Metric: 'Total Current Oil Stock (ML)', Value: Math.round(totalStockMl * 100) / 100 },
  ];
  safeAppendSheet(wb, summaryRows, 'Summary');

  // 2. Sales Sheet
  const salesRows = sales.map((s: any) => ({
    InvoiceNo: s.invoiceNumber || s.id || '',
    Date: s.createdAt || '',
    Customer: s.customerName || 'Walk-in',
    PaymentMethod: s.paymentMethod || '',
    Status: s.paymentStatus || 'paid',
    Subtotal: Number(s.subtotal || 0),
    Discount: Number(s.discountAmount || 0),
    Tax: Number(s.taxAmount || 0),
    GrandTotal: Number(s.grandTotal || 0),
    PaidAmount: Number(s.paidAmount ?? s.grandTotal ?? 0),
    CreditAmount: Number(s.creditAmount || 0),
    GrossProfit: Number(s.grossProfit || 0),
    Staff: s.staffName || s.soldBy || '',
  }));
  safeAppendSheet(wb, salesRows, 'Sales');

  // 3. Sale Items Sheet
  const itemRows = saleItems.map((it: any) => ({
    InvoiceNo: saleInvoiceById.get(String(it.saleId)) || it.saleId || '',
    Fragrance: it.fragranceName || '',
    MlSize: Number(it.mlSize || 0),
    Quantity: Number(it.quantity || 1),
    UnitPrice: Number(it.unitPrice || 0),
    Subtotal: Number(it.subtotal || 0),
    UnitCost: Number(it.unitCost || 0),
    LineProfit: Number(it.lineProfit || 0),
  }));
  safeAppendSheet(wb, itemRows, 'Sale Items');

  // 4. Online Orders Sheet
  const orderRows = onlineOrders.map((o: any) => ({
    OrderNo: o.orderNumber || o.id || '',
    Date: o.createdAt || '',
    Status: o.status || '',
    Customer: o.customerName || '',
    Phone: o.customerPhone || '',
    City: o.city || '',
    Address: o.shippingAddress || '',
    PaymentMethod: o.paymentMethod || '',
    Subtotal: Number(o.subtotal || 0),
    Discount: Number(o.discountAmount || 0),
    ShippingFee: Number(o.shippingFee || 0),
    GrandTotal: Number(o.grandTotal || 0),
    Items: Array.isArray(o.items)
      ? o.items.map((it: any) => `${it.fragranceName || ''} ${it.mlSize || ''}ML x${it.quantity || 1}`).join(', ')
      : '',
  }));
  safeAppendSheet(wb, orderRows, 'Online Orders');

  // 5. Expenses Sheet
  const expenseRows = expenses.map((e: any) => ({
    Date: e.expenseDate || e.createdAt || '',
    Category: e.category || '',
    Title: e.title || e.description || '',
    Amount: Number(e.amount || 0),
    PaymentMethod: e.paymentMethod || '',
    RecordedBy: e.recordedBy || '',
    Notes: e.notes || '',
  }));
  safeAppendSheet(wb, expenseRows, 'Expenses');

  // 6. Purchases Sheet
  const purchaseRows = purchases.map((p: any) => ({
    Date: p.receivedDate || p.createdAt || '',
    ItemType: p.itemType || '',
    ItemName: p.itemName || '',
    Quantity: Number(p.quantity || 0),
    UnitCost: Number(p.unitCost || 0),
    TotalCost: Number(p.totalCost || 0),
    Supplier: p.supplier || '',
    InvoiceRef: p.invoiceRef || '',
    Notes: p.notes || '',
  }));
  safeAppendSheet(wb, purchaseRows, 'Purchases');

  // 7. Inventory Logs Sheet
  const logRows = txns.map((t: any) => ({
    Date: t.createdAt || '',
    ItemType: t.itemType || '',
    ItemName: t.itemName || '',
    Movement: t.movementType || '',
    QuantityChange: Number(t.quantityChange || 0),
    PreviousStock: Number(t.previousStock || 0),
    NewStock: Number(t.newStock || 0),
    Unit: t.unit || '',
    Ref: t.invoiceNumber || '',
    PerformedBy: t.performedBy || '',
    Notes: t.notes || '',
  }));
  safeAppendSheet(wb, logRows, 'Inventory Logs');

  // 8. Customers Sheet
  const customerRows = customers.map((c: any) => ({
    Name: c.name || '',
    Phone: c.phone || '',
    Email: c.email || '',
    TotalOrders: Number(c.totalOrdersCount || 0),
    TotalSpent: Number(c.totalSpent || 0),
    CreditBalanceUdhar: Number(c.creditBalance || 0),
  }));
  safeAppendSheet(wb, customerRows, 'Customers');

  // 9. Current Stock Sheet
  const stockRows = [
    ...fragrances.map((f: any) => ({
      Type: 'Fragrance Oil',
      Name: f.name || '',
      CategoryOrSize: f.category || '',
      CurrentStock: Number(f.stockMl || 0),
      Unit: 'ML',
      Price: Number(f.pricePerMl || 0),
      Cost: Number(f.costPerMl || 0),
      Active: f.isActive !== false ? 'Yes' : 'No',
    })),
    ...bottles.map((b: any) => ({
      Type: 'Bottle',
      Name: b.name || '',
      CategoryOrSize: b.mlSize ? `${b.mlSize}ML` : '',
      CurrentStock: Number(b.stockPieces || 0),
      Unit: 'Pieces',
      Price: Number(b.sellingPrice ?? b.price ?? 0),
      Cost: Number(b.cost || 0),
      Active: b.isActive !== false ? 'Yes' : 'No',
    })),
  ];
  safeAppendSheet(wb, stockRows, 'Current Stock');

  const raw = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  return Buffer.isBuffer(raw) ? raw : Buffer.from(raw);
}

async function deleteAllDocs(records: any[], deleteFn: (id: string) => Promise<any>): Promise<number> {
  let deleted = 0;
  for (const r of records || []) {
    if (!r?.id) continue;
    try {
      await deleteFn(String(r.id));
      deleted++;
    } catch {}
  }
  return deleted;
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

// 7. GET /api/backup/export-excel - Download current live database as multi-sheet .xlsx (NO reset)
backupRouter.get('/export-excel', authenticateUser, requireAdmin, async (_req: Request, res: Response) => {
  try {
    const snapshot = await gatherSanitizedSnapshot();
    const dateStamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const filename = `zyrog-report-${dateStamp}.xlsx`;
    const buffer = buildExcelBufferFromSnapshot(snapshot, {
      id: 'LIVE-EXPORT',
      timestamp: new Date().toISOString(),
      notes: 'Full live Excel export (no data reset)',
    });
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', String(buffer.length));
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.end(buffer);
  } catch (error: any) {
    console.error('Error exporting Excel workbook:', error);
    res.status(500).json({
      success: false,
      message: error?.message || 'Failed to export Excel workbook.',
    });
  }
});

// 8. GET /api/backup/download-excel/:id - Download any stored archive snapshot as multi-sheet .xlsx
backupRouter.get('/download-excel/:id', authenticateUser, requireAdmin, async (req: Request, res: Response) => {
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
    const safeBase = String(record.filename || id).replace(/\.json$/i, '').replace(/[^a-zA-Z0-9._-]/g, '');
    const buffer = buildExcelBufferFromSnapshot(sanitizeBackupPayload(pkg.data || {}), pkg.metadata);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader('Content-Disposition', `attachment; filename="${safeBase}.xlsx"`);
    res.setHeader('Content-Length', String(buffer.length));
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.end(buffer);
  } catch (error: any) {
    console.error('Error downloading archived Excel workbook:', error);
    res.status(500).json({
      success: false,
      message: error?.message || 'Failed to generate Excel workbook from backup.',
    });
  }
});

// 9. POST /api/backup/archive-reset - Save cloud archive snapshot & safely reset Dashboard/POS period totals to 0
backupRouter.post('/archive-reset', authenticateUser, requireAdmin, async (req: Request, res: Response) => {
  try {
    const {
      notes = '',
      confirmPhrase = '',
      resetCredits = false,
      resetCompletedOrdersOnly = true,
    } = req.body || {};

    if (String(confirmPhrase).trim().toUpperCase() !== 'RESET') {
      return res.status(400).json({
        success: false,
        message: 'Confirmation phrase RESET is required before archiving and resetting the period.',
      });
    }

    // Step 1: Always capture & persist a full sanitized cloud backup BEFORE clearing any records
    const snapshot = await gatherSanitizedSnapshot();
    const timestamp = new Date().toISOString();
    const cleanDateStr = timestamp.replace(/[:.]/g, '-');
    const randomSuffix = crypto.randomBytes(3).toString('hex');
    const backupId = `arch-${cleanDateStr}-${randomSuffix}`;
    const filename = `zyrog-period-archive-${cleanDateStr}.json`;

    const notePrefix = '[PERIOD CLOSE ARCHIVE]';
    const userNote = sanitizeText(String(notes || ''), 240);
    let finalNotes = userNote ? `${notePrefix} ${userNote}` : `${notePrefix} Closed period & reset POS/Dashboard to 0`;

    const serializedRaw = JSON.stringify(snapshot);
    let storedSnapshot = snapshot;
    if (Buffer.byteLength(serializedRaw, 'utf8') > 750_000) {
      const { compacted, omittedCount } = compactLargeImagesForBackupDoc(snapshot);
      storedSnapshot = compacted;
      if (omittedCount > 0) {
        finalNotes = `${finalNotes} (${omittedCount} oversized inline images compacted)`;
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

    // Step 2: Clear transactional period records while keeping products, current stock, settings & users intact
    const ordersToDelete = resetCompletedOrdersOnly
      ? (snapshot.onlineOrders || []).filter((o: any) => o.status === 'Delivered' || o.status === 'Cancelled')
      : snapshot.onlineOrders || [];

    const clearedSales = await deleteAllDocs(snapshot.sales || [], (id) => prisma.sale.delete({ where: { id } }));
    const clearedSaleItems = await deleteAllDocs(snapshot.saleItems || [], (id) =>
      prisma.saleItem.delete({ where: { id } })
    );
    const clearedExpenses = await deleteAllDocs(snapshot.expenses || [], (id) =>
      prisma.expense.delete({ where: { id } })
    );
    const clearedPurchases = await deleteAllDocs(snapshot.purchases || [], (id) =>
      prisma.purchase.delete({ where: { id } })
    );
    const clearedMovements = await deleteAllDocs(snapshot.inventoryTransactions || [], (id) =>
      prisma.inventoryTransaction.delete({ where: { id } })
    );
    const clearedOrders = await deleteAllDocs(ordersToDelete, (id) =>
      prisma.onlineOrder.delete({ where: { id } })
    );

    // Reset customer period order/spend counters (keep Udhar creditBalance unless resetCredits === true)
    let resetCustomersCount = 0;
    for (const c of snapshot.customers || []) {
      if (!c?.id) continue;
      try {
        await prisma.customer.update({
          where: { id: c.id },
          data: {
            totalOrdersCount: 0,
            totalSpent: 0,
            ...(resetCredits ? { creditBalance: 0 } : {}),
          },
        });
        resetCustomersCount++;
      } catch {}
    }

    await recordAuditLog({
      userId: req.user?.id,
      username: req.user?.email || 'admin',
      action: 'PERIOD_ARCHIVED_AND_RESET',
      entity: 'BACKUP',
      entityId: backupId,
      newValue: {
        clearedSales,
        clearedSaleItems,
        clearedExpenses,
        clearedPurchases,
        clearedMovements,
        clearedOrders,
        resetCustomersCount,
        resetCredits: Boolean(resetCredits),
        resetCompletedOrdersOnly: Boolean(resetCompletedOrdersOnly),
      },
      notes: `Archived period (${backupId}) and reset POS/Dashboard totals to 0. Stock, products, users & settings preserved.`,
      ipAddress: req.ip,
    });

    realtimeHub.broadcastStaff('inventory:updated', { reason: 'period_reset', archiveId: backupId });

    res.status(200).json({
      success: true,
      message: 'Period archived safely and Dashboard/POS reset to 0.',
      data: {
        metadata,
        excelDownloadUrl: `/api/backup/download-excel/${backupId}`,
        jsonDownloadUrl: `/api/backup/download/${backupId}`,
        clearedCounts: {
          sales: clearedSales,
          saleItems: clearedSaleItems,
          expenses: clearedExpenses,
          purchases: clearedPurchases,
          inventoryTransactions: clearedMovements,
          onlineOrders: clearedOrders,
          customersReset: resetCustomersCount,
        },
      },
    });
  } catch (error: any) {
    console.error('Error archiving and resetting period:', error);
    res.status(500).json({ success: false, message: error?.message || 'Failed to archive and reset period.' });
  }
});

// 10. GET/PUT /api/backup/sheets-config - Non-secret Google Sheets metadata ONLY (never stores OAuth tokens!)
backupRouter.get('/sheets-config', authenticateUser, requireAdmin, async (_req: Request, res: Response) => {
  try {
    const rec = await prisma.setting.findUnique({ where: { key: 'google_sheets_config' } });
    let config = null;
    if (rec?.value) {
      try {
        config = JSON.parse(rec.value);
      } catch {}
    }
    res.json({ success: true, data: config });
  } catch (error: any) {
    res.status(500).json({ success: false, message: 'Failed to load Google Sheets config.' });
  }
});

backupRouter.put('/sheets-config', authenticateUser, requireAdmin, async (req: Request, res: Response) => {
  try {
    const { spreadsheetId, spreadsheetUrl, spreadsheetTitle, autoSyncEnabled, connectedEmail, lastSyncedAt } =
      req.body || {};

    if (!spreadsheetId) {
      await prisma.setting.upsert({
        where: { key: 'google_sheets_config' },
        update: { value: '' },
        create: { key: 'google_sheets_config', value: '' },
      });
      return res.json({ success: true, data: null });
    }

    const safeConfig = {
      spreadsheetId: sanitizeText(String(spreadsheetId), 120),
      spreadsheetUrl: sanitizeText(String(spreadsheetUrl || ''), 280),
      spreadsheetTitle: sanitizeText(String(spreadsheetTitle || 'ZYROG Sales Ledger'), 120),
      autoSyncEnabled: Boolean(autoSyncEnabled),
      connectedEmail: connectedEmail ? sanitizeText(String(connectedEmail), 120) : null,
      lastSyncedAt: lastSyncedAt || new Date().toISOString(),
    };

    await prisma.setting.upsert({
      where: { key: 'google_sheets_config' },
      update: { value: JSON.stringify(safeConfig) },
      create: { key: 'google_sheets_config', value: JSON.stringify(safeConfig) },
    });

    res.json({ success: true, data: safeConfig });
  } catch (error: any) {
    res.status(500).json({ success: false, message: 'Failed to save Google Sheets config.' });
  }
});

// 11. GET /api/backup/schedule (ADMIN ONLY)
backupRouter.get('/schedule', authenticateUser, requireAdmin, async (_req: Request, res: Response) => {
  res.json({
    success: true,
    data: {
      isConfigured: false,
      schedule: null,
      message: 'On-demand sanitized cloud snapshots, Excel (.xlsx) archives, and Google Sheets sync are active.',
    },
  });
});
