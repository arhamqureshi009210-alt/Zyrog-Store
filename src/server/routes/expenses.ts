import { Router, Request, Response } from 'express';
import { prisma } from '../../db/prisma';
import { authenticateUser, requireAdmin, recordAuditLog } from '../middleware/auth';

export const expensesRouter = Router();

// GET /api/expenses - ADMIN ONLY
expensesRouter.get('/', authenticateUser, requireAdmin, async (_req: Request, res: Response) => {
  try {
    const expenses = await prisma.expense.findMany({
      orderBy: { createdAt: 'desc' },
    });

    const formatted = expenses.map((e) => ({
      ...e,
      amount: Number(e.amount),
    }));

    res.json({ success: true, data: formatted });
  } catch (error: any) {
    console.error('Error fetching expenses:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch expenses' });
  }
});

// POST /api/expenses - ADMIN ONLY: Record new business expense
expensesRouter.post('/', authenticateUser, requireAdmin, async (req: Request, res: Response) => {
  try {
    const { title, category, amount, date, notes } = req.body;

    if (!title || !category || amount === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Title, category, and amount are required',
      });
    }

    const createdBy = `Admin (${req.user?.email || 'Admin'})`;

    const created = await prisma.expense.create({
      data: {
        title: title.trim(),
        category: category.trim(),
        amount: Number(amount) || 0,
        date: date || new Date().toISOString().split('T')[0],
        notes: notes?.trim() || null,
        recordedBy: createdBy,
      },
    });

    await recordAuditLog({
      userId: req.user?.id,
      username: req.user?.email || 'admin',
      action: 'EXPENSE_RECORDED',
      entity: 'EXPENSE',
      entityId: created.id,
      newValue: { title: created.title, category: created.category, amount: Number(created.amount) },
      notes: `Expense '${created.title}' (Rs ${created.amount}) recorded by Admin.`,
      ipAddress: req.ip,
    });

    res.status(201).json({
      success: true,
      data: {
        ...created,
        amount: Number(created.amount),
      },
    });
  } catch (error: any) {
    console.error('Error creating expense:', error);
    res.status(500).json({ success: false, message: 'Failed to create expense' });
  }
});

// PATCH /api/expenses/:id - ADMIN ONLY: Edit existing expense
expensesRouter.patch('/:id', authenticateUser, requireAdmin, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { title, category, amount, date, notes } = req.body;

    const existing = await prisma.expense.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Expense not found' });
    }

    const updatedData: Record<string, any> = {};
    if (title !== undefined) updatedData.title = title.trim();
    if (category !== undefined) updatedData.category = category.trim();
    if (amount !== undefined) updatedData.amount = Number(amount) || 0;
    if (date !== undefined) updatedData.date = date;
    if (notes !== undefined) updatedData.notes = notes ? notes.trim() : null;

    const updated = await prisma.expense.update({
      where: { id },
      data: updatedData,
    });

    await recordAuditLog({
      userId: req.user?.id,
      username: req.user?.email || 'admin',
      action: 'EXPENSE_UPDATED',
      entity: 'EXPENSE',
      entityId: id,
      previousValue: { title: existing.title, amount: Number(existing.amount) },
      newValue: { title: updated.title, amount: Number(updated.amount) },
      notes: `Expense '${updated.title}' updated by Admin.`,
      ipAddress: req.ip,
    });

    res.json({
      success: true,
      data: {
        ...updated,
        amount: Number(updated.amount),
      },
    });
  } catch (error: any) {
    console.error('Error updating expense:', error);
    res.status(500).json({ success: false, message: 'Failed to update expense' });
  }
});

// DELETE /api/expenses/:id - ADMIN ONLY
expensesRouter.delete('/:id', authenticateUser, requireAdmin, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const existing = await prisma.expense.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Expense not found' });
    }

    await prisma.expense.delete({ where: { id } });

    await recordAuditLog({
      userId: req.user?.id,
      username: req.user?.email || 'admin',
      action: 'EXPENSE_DELETED',
      entity: 'EXPENSE',
      entityId: id,
      previousValue: { title: existing.title, amount: Number(existing.amount) },
      notes: `Expense '${existing.title}' deleted by Admin.`,
      ipAddress: req.ip,
    });

    res.json({ success: true, message: 'Expense deleted successfully' });
  } catch (error: any) {
    console.error('Error deleting expense:', error);
    res.status(500).json({ success: false, message: 'Failed to delete expense' });
  }
});
