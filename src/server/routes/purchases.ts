import { Router, Request, Response } from 'express';
import { prisma } from '../../db/prisma';
import { authenticateUser, requireAdmin, recordAuditLog } from '../middleware/auth';
import { realtimeHub } from '../realtimeHub';
import { syncStorefrontStockForFragrances } from '../utils/syncStorefrontStock';

export const purchasesRouter = Router();

function roundMoney(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

// GET /api/purchases - ADMIN ONLY
purchasesRouter.get('/', authenticateUser, requireAdmin, async (_req: Request, res: Response) => {
  try {
    const purchases = await prisma.purchase.findMany({
      orderBy: { receivedDate: 'desc' },
    });

    const formatted = purchases.map((p) => ({
      ...p,
      quantity: Number(p.quantity),
      unitCost: Number(p.unitCost),
      totalCost: Number(p.totalCost),
    }));

    res.json({ success: true, data: formatted });
  } catch (error: any) {
    console.error('Error fetching purchases:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch purchases' });
  }
});

// POST /api/purchases - ADMIN ONLY: Manage purchases, suppliers, & stock replenishment
purchasesRouter.post('/', authenticateUser, requireAdmin, async (req: Request, res: Response) => {
  try {
    const {
      itemType,
      itemId,
      quantity,
      unitCost,
      supplier,
      invoiceRef,
      notes,
      updateItemCost = false,
    } = req.body;

    if (!itemType || !itemId || !quantity || !unitCost) {
      return res.status(400).json({
        success: false,
        message: 'itemType, itemId, quantity, and unitCost are required',
      });
    }

    const qty = Number(quantity);
    const cost = Number(unitCost);
    const totalCost = roundMoney(qty * cost);
    const adminEmail = req.user?.email || 'admin';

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
        newStock = roundMoney(previousStock + qty);
        unit = 'ML';

        await tx.fragrance.update({
          where: { id: itemId },
          data: {
            stockMl: newStock,
            ...(updateItemCost && { costPerMl: cost }),
          },
        });
      } else if (itemType === 'bottle') {
        const bottle = await tx.bottle.findUnique({ where: { id: itemId } });
        if (!bottle) throw new Error('Bottle not found');

        itemName = bottle.name;
        previousStock = bottle.stockPieces;
        newStock = previousStock + Math.round(qty);
        unit = 'Pieces';

        await tx.bottle.update({
          where: { id: itemId },
          data: {
            stockPieces: newStock,
            ...(updateItemCost && { cost: cost }),
          },
        });
      } else {
        throw new Error('Invalid itemType');
      }

      const purchase = await tx.purchase.create({
        data: {
          itemType,
          itemId,
          itemName,
          quantity: qty,
          unitCost: cost,
          totalCost,
          supplier: supplier?.trim() || null,
          invoiceRef: invoiceRef?.trim() || null,
          notes: notes?.trim() || null,
        },
      });

      await tx.inventoryTransaction.create({
        data: {
          itemType,
          itemId,
          itemName,
          movementType: 'purchase',
          quantityChange: qty,
          previousStock,
          newStock,
          unit,
          performedBy: `Admin (${adminEmail})`,
          notes: `Purchase Inward: ${supplier || 'Supplier'} (Ref: ${invoiceRef || purchase.id})`,
        },
      });

      return purchase;
    });

    await recordAuditLog({
      userId: req.user?.id,
      username: adminEmail,
      action: 'PURCHASE_RECORDED',
      entity: 'PURCHASE',
      entityId: result.id,
      newValue: { supplier, quantity: qty, totalCost },
      notes: `Purchase from ${supplier || 'supplier'} for Rs ${totalCost} recorded by Admin.`,
      ipAddress: req.ip,
    });

    if (itemType === 'fragrance') {
      await syncStorefrontStockForFragrances([itemId]);
    }
    realtimeHub.broadcastPublic('inventory:updated', {
      updatedFragranceIds: itemType === 'fragrance' ? [itemId] : [],
    });
    realtimeHub.broadcastStaff('inventory:updated', { reason: 'purchase_recorded', itemType, itemId });

    res.status(201).json({
      success: true,
      data: {
        ...result,
        quantity: Number(result.quantity),
        unitCost: Number(result.unitCost),
        totalCost: Number(result.totalCost),
      },
    });
  } catch (error: any) {
    console.error('Error creating purchase:', error);
    res.status(400).json({ success: false, message: error.message || 'Failed to create purchase' });
  }
});
