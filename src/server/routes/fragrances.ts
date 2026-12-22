import { Router, Request, Response } from 'express';
import { prisma } from '../../db/prisma';
import { authenticateUser, requireAdmin, requireStaffOrAdmin, recordAuditLog } from '../middleware/auth';

export const fragrancesRouter = Router();

// GET /api/fragrances (Catalog listing for POS & Admin - Authenticated)
fragrancesRouter.get('/', authenticateUser, requireStaffOrAdmin, async (req: Request, res: Response) => {
  try {
    const isAdmin = req.user?.role === 'ADMIN';
    const fragrances = await prisma.fragrance.findMany({
      orderBy: { name: 'asc' },
    });

    const formatted = fragrances.map((f) => {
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

      // Wholesale costPerMl is strictly restricted to ADMIN
      if (isAdmin) {
        item.costPerMl = Number(f.costPerMl);
      }

      return item;
    });

    res.json({ success: true, data: formatted });
  } catch (error: any) {
    console.error('Error fetching fragrances:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch fragrances' });
  }
});

// POST /api/fragrances - ADMIN ONLY: Add new fragrance & initial cost/price
fragrancesRouter.post('/', authenticateUser, requireAdmin, async (req: Request, res: Response) => {
  try {
    const {
      name,
      category,
      description,
      costPerMl,
      pricePerMl,
      stockMl,
      minStockAlertMl,
      sku,
      isActive,
    } = req.body;

    if (!name || !category) {
      return res.status(400).json({ success: false, message: 'Name and category are required' });
    }

    const created = await prisma.fragrance.create({
      data: {
        name: name.trim(),
        category: category.trim(),
        description: description?.trim() || null,
        costPerMl: Number(costPerMl) || 0,
        pricePerMl: Number(pricePerMl) || 0,
        stockMl: Number(stockMl) || 0,
        minStockAlertMl: Number(minStockAlertMl) || 0,
        isActive: isActive !== false,
        sku: sku?.trim() || null,
      },
    });

    await recordAuditLog({
      userId: req.user?.id,
      username: req.user?.email || 'admin',
      action: 'FRAGRANCE_CREATED',
      entity: 'FRAGRANCE',
      entityId: created.id,
      newValue: { name: created.name, costPerMl, pricePerMl },
      notes: `Fragrance '${created.name}' created by Admin ${req.user?.email}.`,
      ipAddress: req.ip,
    });

    res.status(201).json({
      success: true,
      data: {
        ...created,
        costPerMl: Number(created.costPerMl),
        pricePerMl: Number(created.pricePerMl),
        stockMl: Number(created.stockMl),
        minStockAlertMl: Number(created.minStockAlertMl),
      },
    });
  } catch (error: any) {
    console.error('Error creating fragrance:', error);
    res.status(500).json({ success: false, message: 'Failed to create fragrance' });
  }
});

// PATCH /api/fragrances/:id - ADMIN ONLY: Edit fragrance, cost, price, or details
fragrancesRouter.patch('/:id', authenticateUser, requireAdmin, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const {
      name,
      category,
      description,
      costPerMl,
      pricePerMl,
      stockMl,
      minStockAlertMl,
      sku,
      isActive,
    } = req.body;

    const existing = await prisma.fragrance.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Fragrance not found' });
    }

    const updated = await prisma.fragrance.update({
      where: { id },
      data: {
        ...(name !== undefined && { name: name.trim() }),
        ...(category !== undefined && { category: category.trim() }),
        ...(description !== undefined && { description: description?.trim() || null }),
        ...(costPerMl !== undefined && { costPerMl: Number(costPerMl) }),
        ...(pricePerMl !== undefined && { pricePerMl: Number(pricePerMl) }),
        ...(stockMl !== undefined && { stockMl: Number(stockMl) }),
        ...(minStockAlertMl !== undefined && { minStockAlertMl: Number(minStockAlertMl) }),
        ...(sku !== undefined && { sku: sku?.trim() || null }),
        ...(isActive !== undefined && { isActive: Boolean(isActive) }),
      },
    });

    if (costPerMl !== undefined && Number(costPerMl) !== Number(existing.costPerMl)) {
      await recordAuditLog({
        userId: req.user?.id,
        username: req.user?.email || 'admin',
        action: 'FRAGRANCE_COST_CHANGE',
        entity: 'FRAGRANCE',
        entityId: id,
        previousValue: { costPerMl: Number(existing.costPerMl) },
        newValue: { costPerMl: Number(costPerMl) },
        notes: `Cost changed from Rs ${existing.costPerMl} to Rs ${costPerMl}/ML for '${existing.name}'.`,
        ipAddress: req.ip,
      });
    }

    if (pricePerMl !== undefined && Number(pricePerMl) !== Number(existing.pricePerMl)) {
      await recordAuditLog({
        userId: req.user?.id,
        username: req.user?.email || 'admin',
        action: 'FRAGRANCE_PRICE_CHANGE',
        entity: 'FRAGRANCE',
        entityId: id,
        previousValue: { pricePerMl: Number(existing.pricePerMl) },
        newValue: { pricePerMl: Number(pricePerMl) },
        notes: `Price changed from Rs ${existing.pricePerMl} to Rs ${pricePerMl}/ML for '${existing.name}'.`,
        ipAddress: req.ip,
      });
    }

    res.json({
      success: true,
      data: {
        ...updated,
        costPerMl: Number(updated.costPerMl),
        pricePerMl: Number(updated.pricePerMl),
        stockMl: Number(updated.stockMl),
        minStockAlertMl: Number(updated.minStockAlertMl),
      },
    });
  } catch (error: any) {
    console.error('Error updating fragrance:', error);
    res.status(500).json({ success: false, message: 'Failed to update fragrance' });
  }
});

// PATCH /api/fragrances/:id/status - ADMIN ONLY: Toggle active/inactive
fragrancesRouter.patch('/:id/status', authenticateUser, requireAdmin, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const existing = await prisma.fragrance.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Fragrance not found' });
    }

    const updated = await prisma.fragrance.update({
      where: { id },
      data: { isActive: !existing.isActive },
    });

    await recordAuditLog({
      userId: req.user?.id,
      username: req.user?.email || 'admin',
      action: 'FRAGRANCE_STATUS_TOGGLE',
      entity: 'FRAGRANCE',
      entityId: id,
      previousValue: { isActive: existing.isActive },
      newValue: { isActive: updated.isActive },
      notes: `Status toggled to ${updated.isActive ? 'active' : 'inactive'} for '${existing.name}'.`,
      ipAddress: req.ip,
    });

    res.json({
      success: true,
      data: {
        ...updated,
        costPerMl: Number(updated.costPerMl),
        pricePerMl: Number(updated.pricePerMl),
        stockMl: Number(updated.stockMl),
        minStockAlertMl: Number(updated.minStockAlertMl),
      },
    });
  } catch (error: any) {
    console.error('Error toggling fragrance status:', error);
    res.status(500).json({ success: false, message: 'Failed to toggle fragrance status' });
  }
});

// DELETE /api/fragrances/:id - ADMIN ONLY: Remove fragrance
fragrancesRouter.delete('/:id', authenticateUser, requireAdmin, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const existing = await prisma.fragrance.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Fragrance not found' });
    }

    await prisma.fragrance.delete({ where: { id } });

    await recordAuditLog({
      userId: req.user?.id,
      username: req.user?.email || 'admin',
      action: 'FRAGRANCE_DELETED',
      entity: 'FRAGRANCE',
      entityId: id,
      previousValue: { name: existing.name },
      notes: `Fragrance '${existing.name}' deleted by Admin.`,
      ipAddress: req.ip,
    });

    res.json({ success: true, message: 'Fragrance deleted successfully' });
  } catch (error: any) {
    console.error('Error deleting fragrance:', error);
    res.status(500).json({ success: false, message: 'Failed to delete fragrance' });
  }
});
