import { Router, Request, Response } from 'express';
import { prisma } from '../../db/prisma';
import { authenticateUser, requireAdmin, requireStaffOrAdmin, recordAuditLog } from '../middleware/auth';

export const inventoryRouter = Router();

// GET /api/inventory (Catalog inventory for POS & Management - Authenticated)
inventoryRouter.get('/', authenticateUser, requireStaffOrAdmin, async (req: Request, res: Response) => {
  try {
    const isAdmin = req.user?.role === 'ADMIN';
    const [fragrances, bottles] = await Promise.all([
      prisma.fragrance.findMany({ orderBy: { name: 'asc' } }),
      prisma.bottle.findMany({ orderBy: { sizeMl: 'asc' } }),
    ]);

    res.json({
      success: true,
      data: {
        fragrances: fragrances.map((f) => {
          const item: any = {
            id: f.id,
            name: f.name,
            category: f.category,
            description: f.description || '',
            pricePerMl: Number(f.pricePerMl),
            stockMl: Number(f.stockMl),
            minStockAlertMl: Number(f.minStockAlertMl),
            isActive: f.isActive,
            sku: f.sku || undefined,
            createdAt: f.createdAt,
            updatedAt: f.updatedAt,
          };
          if (isAdmin) {
            item.costPerMl = Number(f.costPerMl);
          }
          return item;
        }),
        bottles: bottles.map((b) => {
          const item: any = {
            id: b.id,
            name: b.name,
            sizeMl: Number(b.sizeMl),
            price: Number(b.price),
            stockPieces: b.stockPieces,
            minStockAlertPieces: b.minStockAlertPieces,
            description: b.description || '',
            isActive: b.isActive,
            createdAt: b.createdAt,
            updatedAt: b.updatedAt,
          };
          if (isAdmin) {
            item.cost = Number(b.cost);
          }
          return item;
        }),
      },
    });
  } catch (error: any) {
    console.error('Error fetching inventory:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch inventory' });
  }
});

// GET /api/inventory/transactions (Authenticated audit trail)
inventoryRouter.get('/transactions', authenticateUser, requireStaffOrAdmin, async (_req: Request, res: Response) => {
  try {
    const transactions = await prisma.inventoryTransaction.findMany({
      orderBy: { createdAt: 'desc' },
      take: 200,
    });

    const formatted = transactions.map((t) => ({
      ...t,
      quantityChange: Number(t.quantityChange),
      previousStock: Number(t.previousStock),
      newStock: Number(t.newStock),
    }));

    res.json({ success: true, data: formatted });
  } catch (error: any) {
    console.error('Error fetching inventory transactions:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch inventory transactions' });
  }
});

// GET /api/inventory/alerts - Deduped low-stock alerts (suppresses acknowledged alerts until stock drops further or recovers above threshold)
inventoryRouter.get('/alerts', authenticateUser, requireStaffOrAdmin, async (_req: Request, res: Response) => {
  try {
    const [fragrances, bottles, acks] = await Promise.all([
      prisma.fragrance.findMany(),
      prisma.bottle.findMany(),
      prisma.stockAlertAck.findMany(),
    ]);

    const ackMap = new Map<string, any>();
    for (const a of acks || []) {
      ackMap.set(`${a.itemType}:${a.itemId}`, a);
    }

    const alerts: any[] = [];

    for (const f of fragrances || []) {
      if (f.isActive === false) continue;
      const stock = Number(f.stockMl) || 0;
      const threshold = Number(f.minStockAlertMl) || 0;
      const key = `fragrance:${f.id}`;
      const ack = ackMap.get(key);

      if (stock > threshold) {
        if (ack) {
          await prisma.stockAlertAck.delete({ where: { id: ack.id } }).catch(() => {});
        }
        continue;
      }

      // Suppress if already acknowledged at or below this exact stock level (unless out of stock vs had stock, or dropped lower)
      if (ack && Number(ack.acknowledgedAtStock) <= stock) {
        continue;
      }

      alerts.push({
        itemType: 'fragrance',
        itemId: f.id,
        itemName: f.name,
        currentStock: stock,
        threshold,
        unit: 'ML',
        severity: stock <= 50 ? 'critical' : 'warning',
      });
    }

    for (const b of bottles || []) {
      if (b.isActive === false) continue;
      const stock = Number(b.stockPieces) || 0;
      const threshold = Number(b.minStockAlertPieces) || 0;
      const key = `bottle:${b.id}`;
      const ack = ackMap.get(key);

      if (stock > threshold) {
        if (ack) {
          await prisma.stockAlertAck.delete({ where: { id: ack.id } }).catch(() => {});
        }
        continue;
      }

      if (ack && Number(ack.acknowledgedAtStock) <= stock) {
        continue;
      }

      alerts.push({
        itemType: 'bottle',
        itemId: b.id,
        itemName: b.name,
        currentStock: stock,
        threshold,
        unit: 'Pieces',
        severity: stock <= 3 ? 'critical' : 'warning',
      });
    }

    res.json({ success: true, data: alerts });
  } catch (error) {
    console.error('Error checking low stock alerts:', error);
    res.status(500).json({ success: false, message: 'Failed to load low stock alerts' });
  }
});

// POST /api/inventory/alerts/ack - Acknowledge a low stock alert so it stops repeating
inventoryRouter.post('/alerts/ack', authenticateUser, requireStaffOrAdmin, async (req: Request, res: Response) => {
  try {
    const itemType = req.body?.itemType === 'bottle' ? 'bottle' : req.body?.itemType === 'fragrance' ? 'fragrance' : null;
    const itemId = String(req.body?.itemId || '').trim();
    if (!itemType || !itemId || !/^[a-zA-Z0-9_-]{3,80}$/.test(itemId)) {
      return res.status(400).json({ success: false, message: 'Valid itemType and itemId required' });
    }

    let currentStock = 0;
    if (itemType === 'fragrance') {
      const f = await prisma.fragrance.findUnique({ where: { id: itemId } });
      if (!f) return res.status(404).json({ success: false, message: 'Fragrance not found' });
      currentStock = Number(f.stockMl) || 0;
    } else {
      const b = await prisma.bottle.findUnique({ where: { id: itemId } });
      if (!b) return res.status(404).json({ success: false, message: 'Bottle not found' });
      currentStock = Number(b.stockPieces) || 0;
    }

    const ackId = `ack_${itemType}_${itemId}`;
    const saved = await prisma.stockAlertAck.upsert({
      where: { id: ackId },
      update: {
        itemType,
        itemId,
        acknowledgedAtStock: currentStock,
        acknowledgedBy: req.user?.email || 'staff',
        acknowledgedAt: new Date().toISOString(),
      },
      create: {
        id: ackId,
        itemType,
        itemId,
        acknowledgedAtStock: currentStock,
        acknowledgedBy: req.user?.email || 'staff',
        acknowledgedAt: new Date().toISOString(),
      },
    });

    res.json({ success: true, data: saved });
  } catch (error) {
    console.error('Error acknowledging alert:', error);
    res.status(500).json({ success: false, message: 'Failed to acknowledge alert' });
  }
});

// POST /api/inventory/adjust (Manual Stock Adjustment / Inventory Corrections) - ADMIN ONLY
inventoryRouter.post('/adjust', authenticateUser, requireAdmin, async (req: Request, res: Response) => {
  try {
    const { itemType, itemId, quantityChange, movementType, notes } = req.body;

    if (!itemType || !itemId || quantityChange === undefined) {
      return res.status(400).json({
        success: false,
        message: 'itemType, itemId, and quantityChange are required',
      });
    }

    const change = Number(quantityChange);
    if (isNaN(change) || change === 0) {
      return res.status(400).json({ success: false, message: 'Invalid quantity change' });
    }

    const operatorName = `Admin ${req.user!.email}`;

    const result = await prisma.$transaction(async (tx) => {
      let itemName = '';
      let previousStock = 0;
      let newStock = 0;
      let unit = '';

      if (itemType === 'fragrance') {
        const fragrance = await tx.fragrance.findUnique({ where: { id: itemId } });
        if (!fragrance) throw new Error('Fragrance not found');

        itemName = fragrance.name;
        previousStock = Number(fragrance.stockMl);
        newStock = Math.max(0, previousStock + change);
        unit = 'ML';

        await tx.fragrance.update({
          where: { id: itemId },
          data: { stockMl: newStock },
        });
      } else if (itemType === 'bottle') {
        const bottle = await tx.bottle.findUnique({ where: { id: itemId } });
        if (!bottle) throw new Error('Bottle not found');

        itemName = bottle.name;
        previousStock = bottle.stockPieces;
        newStock = Math.max(0, previousStock + Math.round(change));
        unit = 'Pieces';

        await tx.bottle.update({
          where: { id: itemId },
          data: { stockPieces: newStock },
        });
      } else {
        throw new Error('Invalid itemType');
      }

      const transactionLog = await tx.inventoryTransaction.create({
        data: {
          itemType,
          itemId,
          itemName,
          movementType: movementType || (change > 0 ? 'adjustment' : 'damage'),
          quantityChange: change,
          previousStock,
          newStock,
          unit,
          performedBy: operatorName,
          notes: notes || 'Admin stock correction',
        },
      });

      return {
        transaction: {
          ...transactionLog,
          quantityChange: Number(transactionLog.quantityChange),
          previousStock: Number(transactionLog.previousStock),
          newStock: Number(transactionLog.newStock),
        },
        newStock,
      };
    });

    await recordAuditLog({
      userId: req.user?.id,
      username: req.user?.email || 'admin',
      action: 'STOCK_ADJUSTMENT',
      entity: 'INVENTORY',
      entityId: itemId,
      previousValue: { previousStock: result.transaction.previousStock },
      newValue: { newStock: result.newStock, delta: change },
      notes: `${movementType || 'Correction'} of ${change} ${result.transaction.unit} for '${result.transaction.itemName}'.`,
      ipAddress: req.ip,
    });

    res.json({ success: true, data: result });
  } catch (error: any) {
    console.error('Error adjusting inventory:', error);
    res.status(400).json({ success: false, message: error.message || 'Failed to adjust inventory' });
  }
});

// POST /api/inventory/bottles (Create Bottle SKU) - ADMIN ONLY
inventoryRouter.post('/bottles', authenticateUser, requireAdmin, async (req: Request, res: Response) => {
  try {
    const { name, sizeMl, cost, price, stockPieces, minStockAlertPieces, description, isActive } =
      req.body;

    if (!name || sizeMl === undefined) {
      return res.status(400).json({ success: false, message: 'Name and sizeMl are required' });
    }

    const created = await prisma.bottle.create({
      data: {
        name: name.trim(),
        sizeMl: Number(sizeMl),
        cost: Number(cost) || 0,
        price: Number(price) || 0,
        stockPieces: Number(stockPieces) || 0,
        minStockAlertPieces: Number(minStockAlertPieces) || 5,
        description: description?.trim() || null,
        isActive: isActive !== false,
      },
    });

    await recordAuditLog({
      userId: req.user?.id,
      username: req.user?.email || 'admin',
      action: 'BOTTLE_SKU_CREATED',
      entity: 'BOTTLE',
      entityId: created.id,
      newValue: { name: created.name, cost: created.cost, price: created.price },
      notes: `Bottle SKU '${created.name}' created by Admin.`,
      ipAddress: req.ip,
    });

    res.status(201).json({
      success: true,
      data: {
        ...created,
        sizeMl: Number(created.sizeMl),
        cost: Number(created.cost),
        price: Number(created.price),
      },
    });
  } catch (error: any) {
    console.error('Error creating bottle SKU:', error);
    res.status(500).json({ success: false, message: 'Failed to create bottle SKU' });
  }
});

// PATCH /api/inventory/bottles/:id - ADMIN ONLY
inventoryRouter.patch('/bottles/:id', authenticateUser, requireAdmin, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { name, sizeMl, cost, price, stockPieces, minStockAlertPieces, description, isActive } =
      req.body;

    const existing = await prisma.bottle.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Bottle not found' });
    }

    const updated = await prisma.bottle.update({
      where: { id },
      data: {
        ...(name !== undefined && { name: name.trim() }),
        ...(sizeMl !== undefined && { sizeMl: Number(sizeMl) }),
        ...(cost !== undefined && { cost: Number(cost) }),
        ...(price !== undefined && { price: Number(price) }),
        ...(stockPieces !== undefined && { stockPieces: Number(stockPieces) }),
        ...(minStockAlertPieces !== undefined && {
          minStockAlertPieces: Number(minStockAlertPieces),
        }),
        ...(description !== undefined && { description: description?.trim() || null }),
        ...(isActive !== undefined && { isActive: Boolean(isActive) }),
      },
    });

    if (cost !== undefined && Number(cost) !== Number(existing.cost)) {
      await recordAuditLog({
        userId: req.user?.id,
        username: req.user?.email || 'admin',
        action: 'BOTTLE_COST_CHANGE',
        entity: 'BOTTLE',
        entityId: id,
        previousValue: { cost: Number(existing.cost) },
        newValue: { cost: Number(cost) },
        notes: `Bottle '${existing.name}' cost changed to Rs ${cost}.`,
        ipAddress: req.ip,
      });
    }

    res.json({
      success: true,
      data: {
        ...updated,
        sizeMl: Number(updated.sizeMl),
        cost: Number(updated.cost),
        price: Number(updated.price),
      },
    });
  } catch (error: any) {
    console.error('Error updating bottle:', error);
    res.status(500).json({ success: false, message: 'Failed to update bottle' });
  }
});

// DELETE /api/inventory/bottles/:id - ADMIN ONLY
inventoryRouter.delete('/bottles/:id', authenticateUser, requireAdmin, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const existing = await prisma.bottle.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Bottle not found' });
    }

    await prisma.bottle.delete({ where: { id } });

    await recordAuditLog({
      userId: req.user?.id,
      username: req.user?.email || 'admin',
      action: 'BOTTLE_DELETED',
      entity: 'BOTTLE',
      entityId: id,
      previousValue: { name: existing.name },
      notes: `Bottle '${existing.name}' deleted.`,
      ipAddress: req.ip,
    });

    res.json({ success: true, message: 'Bottle deleted successfully' });
  } catch (error: any) {
    console.error('Error deleting bottle:', error);
    res.status(500).json({ success: false, message: 'Failed to delete bottle' });
  }
});
