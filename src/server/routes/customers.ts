import { Router, Request, Response } from 'express';
import { prisma } from '../../db/prisma';
import { authenticateUser, requireStaffOrAdmin, recordAuditLog } from '../middleware/auth';

export const customersRouter = Router();

function roundMoney(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

// All customer directory endpoints strictly require Staff or Admin auth
customersRouter.use(authenticateUser, requireStaffOrAdmin);

// GET /api/customers
customersRouter.get('/', async (_req: Request, res: Response) => {
  try {
    const customers = await prisma.customer.findMany({
      orderBy: { name: 'asc' },
    });

    const formatted = customers.map((c) => ({
      ...c,
      totalOrdersCount: typeof c.totalOrdersCount === 'object' && c.totalOrdersCount !== null
        ? Number((c.totalOrdersCount as any).increment || 0)
        : Number(c.totalOrdersCount || 0),
      totalSpent: typeof c.totalSpent === 'object' && c.totalSpent !== null
        ? Number((c.totalSpent as any).increment || 0)
        : Number(c.totalSpent || 0),
      creditBalance: Number((c as any).creditBalance || 0),
    }));

    res.json({ success: true, data: formatted });
  } catch (error: any) {
    console.error('Error fetching customers:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch customers' });
  }
});

// POST /api/customers
customersRouter.post('/', async (req: Request, res: Response) => {
  try {
    const { name, phone, email, address, city, notes } = req.body;

    if (!name || !phone) {
      return res.status(400).json({ success: false, message: 'Name and phone are required' });
    }

    const created = await prisma.customer.create({
      data: {
        name: name.trim(),
        phone: phone.trim(),
        email: email?.trim() || null,
        address: address?.trim() || null,
        city: city?.trim() || null,
        notes: notes?.trim() || null,
        totalOrdersCount: 0,
        totalSpent: 0,
        creditBalance: 0,
      },
    });

    res.status(201).json({
      success: true,
      data: {
        ...created,
        totalSpent: Number(created.totalSpent),
        creditBalance: Number((created as any).creditBalance || 0),
      },
    });
  } catch (error: any) {
    console.error('Error creating customer:', error);
    res.status(500).json({ success: false, message: 'Failed to create customer' });
  }
});

// PATCH /api/customers/:id
customersRouter.patch('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { name, phone, email, address, city, notes } = req.body;

    const existing = await prisma.customer.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Customer not found' });
    }

    const updated = await prisma.customer.update({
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

    res.json({
      success: true,
      data: {
        ...updated,
        totalSpent: Number(updated.totalSpent),
        creditBalance: Number((updated as any).creditBalance || 0),
      },
    });
  } catch (error: any) {
    console.error('Error updating customer:', error);
    res.status(500).json({ success: false, message: 'Failed to update customer' });
  }
});

// POST /api/customers/:id/pay-credit - Receive payment towards customer Credit (Udhar) balance
customersRouter.post('/:id/pay-credit', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const rawAmount = roundMoney(Number(req.body?.amount));
    const notes = String(req.body?.notes || '').trim().slice(0, 200);

    if (!Number.isFinite(rawAmount) || rawAmount <= 0) {
      return res.status(400).json({ success: false, message: 'Please enter a valid positive payment amount.' });
    }

    const existing = await prisma.customer.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Customer not found' });
    }

    const currentCredit = roundMoney(Number((existing as any).creditBalance || 0));
    if (currentCredit <= 0) {
      return res.status(400).json({ success: false, message: 'This customer has no outstanding credit balance.' });
    }
    if (rawAmount > currentCredit + 0.01) {
      return res.status(400).json({
        success: false,
        message: `Payment Rs. ${rawAmount.toLocaleString()} exceeds current credit due (Rs. ${currentCredit.toLocaleString()}).`,
      });
    }

    const remainingCredit = roundMoney(Math.max(0, currentCredit - rawAmount));
    const updated = await prisma.customer.update({
      where: { id },
      data: { creditBalance: remainingCredit },
    });

    await recordAuditLog({
      userId: req.user?.id,
      username: req.user?.email || 'staff',
      action: 'CUSTOMER_CREDIT_PAYMENT',
      entity: 'CUSTOMER',
      entityId: id,
      previousValue: { creditBalance: currentCredit },
      newValue: { paidAmount: rawAmount, creditBalance: remainingCredit },
      notes: notes || `Received Rs. ${rawAmount} credit (Udhar) payment from ${existing.name}.`,
      ipAddress: req.ip,
    });

    res.json({
      success: true,
      data: {
        ...updated,
        totalSpent: Number(updated.totalSpent),
        creditBalance: remainingCredit,
      },
    });
  } catch (error: any) {
    console.error('Error recording customer credit payment:', error);
    res.status(500).json({ success: false, message: 'Failed to record credit payment' });
  }
});

// GET /api/customers/:id/history - Retrieve customer purchase history
customersRouter.get('/:id/history', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const customer = await prisma.customer.findUnique({ where: { id } });
    if (!customer) {
      return res.status(404).json({ success: false, message: 'Customer not found' });
    }

    const sales = await prisma.sale.findMany({
      where: { customerId: id },
      include: { items: true },
      orderBy: { createdAt: 'desc' },
    });

    res.json({
      success: true,
      data: {
        customer: {
          ...customer,
          totalSpent: Number(customer.totalSpent),
          creditBalance: Number((customer as any).creditBalance || 0),
        },
        sales,
      },
    });
  } catch (error: any) {
    console.error('Error fetching customer history:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch customer history' });
  }
});
