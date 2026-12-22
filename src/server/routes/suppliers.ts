import { Router, Request, Response } from 'express';
import { prisma } from '../../db/prisma';
import { authenticateUser, requireAdmin, recordAuditLog } from '../middleware/auth';

export const suppliersRouter = Router();

function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 7)}`;
}

// GET /api/suppliers - ADMIN ONLY
suppliersRouter.get('/', authenticateUser, requireAdmin, async (_req: Request, res: Response) => {
  try {
    const suppliers = await (prisma as any).supplier?.findMany?.({
      orderBy: { name: 'asc' },
    }) || [];

    // Also get purchases to calculate totalPurchases and balance
    const purchases = await prisma.purchase.findMany();

    const formatted = suppliers.map((s: any) => {
      const supplierPurchases = purchases.filter((p) => p.supplier?.toLowerCase() === s.name.toLowerCase());
      const totalPurchasesAmount = supplierPurchases.reduce((sum, p) => sum + Number(p.totalCost), 0);
      return {
        ...s,
        totalPurchasesCount: supplierPurchases.length,
        totalPurchasesAmount: Math.round((totalPurchasesAmount + Number.EPSILON) * 100) / 100,
      };
    });

    res.json({ success: true, data: formatted });
  } catch (error: any) {
    console.error('Error fetching suppliers:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch suppliers' });
  }
});

// POST /api/suppliers - ADMIN ONLY
suppliersRouter.post('/', authenticateUser, requireAdmin, async (req: Request, res: Response) => {
  try {
    const { name, phone, email, address, city, notes } = req.body;

    if (!name?.trim()) {
      return res.status(400).json({ success: false, message: 'Supplier name is required' });
    }

    const newSupplier = {
      id: generateId('sup'),
      name: name.trim(),
      phone: phone?.trim() || null,
      email: email?.trim() || null,
      address: address?.trim() || null,
      city: city?.trim() || null,
      notes: notes?.trim() || null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    let created = newSupplier;
    if ((prisma as any).supplier?.create) {
      created = await (prisma as any).supplier.create({ data: newSupplier });
    }

    await recordAuditLog({
      userId: req.user?.id,
      username: req.user?.email || 'admin',
      action: 'SUPPLIER_CREATED',
      entity: 'SUPPLIER',
      entityId: created.id,
      newValue: { name: created.name, phone: created.phone },
      notes: `Supplier '${created.name}' created by Admin.`,
      ipAddress: req.ip,
    });

    res.status(201).json({ success: true, data: created });
  } catch (error: any) {
    console.error('Error creating supplier:', error);
    res.status(500).json({ success: false, message: 'Failed to create supplier' });
  }
});

// PATCH /api/suppliers/:id - ADMIN ONLY
suppliersRouter.patch('/:id', authenticateUser, requireAdmin, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { name, phone, email, address, city, notes } = req.body;

    if (!(prisma as any).supplier?.update) {
      return res.status(500).json({ success: false, message: 'Supplier store not available' });
    }

    const updated = await (prisma as any).supplier.update({
      where: { id },
      data: {
        ...(name !== undefined && { name: name.trim() }),
        ...(phone !== undefined && { phone: phone.trim() }),
        ...(email !== undefined && { email: email?.trim() || null }),
        ...(address !== undefined && { address: address?.trim() || null }),
        ...(city !== undefined && { city: city?.trim() || null }),
        ...(notes !== undefined && { notes: notes?.trim() || null }),
      },
    });

    res.json({ success: true, data: updated });
  } catch (error: any) {
    console.error('Error updating supplier:', error);
    res.status(500).json({ success: false, message: 'Failed to update supplier' });
  }
});
