import { Router, Request, Response } from 'express';
import { prisma } from '../../db/prisma';
import { authenticateUser, requireStaffOrAdmin } from '../middleware/auth';

export const dashboardRouter = Router();

function roundMoney(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

// GET /api/dashboard/summary - Authenticated (Role-restricted profit visibility)
dashboardRouter.get('/summary', authenticateUser, requireStaffOrAdmin, async (req: Request, res: Response) => {
  try {
    const period = (req.query.period as string) || 'today';

    // Strict role check: Only verified ADMIN users can view profit and cost metrics
    const canViewProfit = req.user?.role === 'ADMIN';

    const now = new Date();
    const qStartDate = req.query.startDate as string | undefined;
    const qEndDate = req.query.endDate as string | undefined;

    let startDate: Date;
    let endDate: Date | undefined;

    if (qStartDate) {
      startDate = new Date(qStartDate);
      if (qEndDate) {
        endDate = new Date(qEndDate);
        if (qEndDate.length <= 10) {
          endDate.setHours(23, 59, 59, 999);
        }
      }
    } else if (period === 'today') {
      startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    } else if (period === 'week') {
      const day = now.getDay();
      startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (day === 0 ? 6 : day - 1));
    } else if (period === 'month') {
      startDate = new Date(now.getFullYear(), now.getMonth(), 1);
    } else if (period === 'year') {
      startDate = new Date(now.getFullYear(), 0, 1);
    } else {
      startDate = new Date(2000, 0, 1);
    }

    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const todayDateStr = now.toISOString().split('T')[0];

    const periodFilter: Record<string, any> = { gte: startDate };
    if (endDate) {
      periodFilter.lte = endDate;
    }

    const [
      allFragrances,
      allBottles,
      todaySalesList,
      periodSalesList,
      todayExpensesList,
      periodExpensesList,
      recentSales,
    ] = await Promise.all([
      prisma.fragrance.findMany(),
      prisma.bottle.findMany(),
      prisma.sale.findMany({
        where: { createdAt: { gte: todayStart } },
        include: { items: true },
      }),
      prisma.sale.findMany({
        where: { createdAt: periodFilter },
        include: { items: true },
      }),
      prisma.expense.findMany({
        where: { date: todayDateStr },
      }),
      prisma.expense.findMany({
        where: { createdAt: periodFilter },
      }),
      prisma.sale.findMany({
        take: 10,
        orderBy: { createdAt: 'desc' },
        include: { items: true },
      }),
    ]);

    let totalFragranceStockMl = 0;
    let lowStockFragrancesCount = 0;
    for (const f of allFragrances) {
      const stock = Number(f.stockMl);
      totalFragranceStockMl += stock;
      if (stock <= Number(f.minStockAlertMl)) {
        lowStockFragrancesCount++;
      }
    }

    let totalBottleStockPieces = 0;
    let lowStockBottlesCount = 0;
    for (const b of allBottles) {
      totalBottleStockPieces += b.stockPieces;
      if (b.stockPieces <= b.minStockAlertPieces) {
        lowStockBottlesCount++;
      }
    }

    // Today's metrics
    const todayOrdersCount = todaySalesList.length;
    let todaySales = 0;
    let todayProductCost = 0;
    for (const s of todaySalesList) {
      todaySales = roundMoney(todaySales + Number(s.grandTotal));
      todayProductCost = roundMoney(todayProductCost + Number(s.totalCost));
    }
    const todayGrossProfit = roundMoney(todaySales - todayProductCost);
    const todayExpenses = todayExpensesList.reduce((sum, e) => roundMoney(sum + Number(e.amount)), 0);
    const todayNetProfit = roundMoney(todayGrossProfit - todayExpenses);

    // Period metrics
    let periodSales = 0;
    let periodProductCost = 0;
    const paymentBreakdown: Record<string, number> = {};

    for (const s of periodSalesList) {
      const gTotal = Number(s.grandTotal);
      periodSales = roundMoney(periodSales + gTotal);
      periodProductCost = roundMoney(periodProductCost + Number(s.totalCost));
      paymentBreakdown[s.paymentMethod] = roundMoney((paymentBreakdown[s.paymentMethod] || 0) + gTotal);
    }
    const periodGrossProfit = roundMoney(periodSales - periodProductCost);
    const periodExpenses = periodExpensesList.reduce((sum, e) => roundMoney(sum + Number(e.amount)), 0);
    const periodNetProfit = roundMoney(periodGrossProfit - periodExpenses);

    const metrics = {
      todaySales,
      todayOrdersCount,
      todayExpenses,
      // Redact sensitive profit and cost information if caller is STAFF
      todayProductCost: canViewProfit ? todayProductCost : 0,
      todayGrossProfit: canViewProfit ? todayGrossProfit : 0,
      todayNetProfit: canViewProfit ? todayNetProfit : 0,
      lowStockFragrancesCount,
      lowStockBottlesCount,
      totalFragranceStockMl,
      totalBottleStockPieces,
      canViewProfit,
    };

    const periodMetrics = {
      sales: periodSales,
      expenses: periodExpenses,
      cost: canViewProfit ? periodProductCost : 0,
      grossProfit: canViewProfit ? periodGrossProfit : 0,
      netProfit: canViewProfit ? periodNetProfit : 0,
      ordersCount: periodSalesList.length,
      paymentBreakdown,
    };

    const formattedRecentSales = recentSales.map((s) => ({
      ...s,
      subtotal: Number(s.subtotal),
      totalCost: canViewProfit ? Number(s.totalCost) : 0,
      discountAmount: Number(s.discountAmount),
      taxRatePercent: Number(s.taxRatePercent),
      taxAmount: Number(s.taxAmount),
      grandTotal: Number(s.grandTotal),
      grossProfit: canViewProfit ? Number(s.grossProfit) : 0,
      tenderAmount: Number(s.tenderAmount),
      changeDue: Number(s.changeDue),
      splitDetails: s.splitDetails ? JSON.parse(s.splitDetails) : undefined,
      items: s.items.map((it) => ({
        ...it,
        mlSize: Number(it.mlSize),
        costPerMlAtSale: canViewProfit ? Number(it.costPerMlAtSale) : 0,
        pricePerMlAtSale: Number(it.pricePerMlAtSale),
        bottleCostAtSale: canViewProfit ? Number(it.bottleCostAtSale) : 0,
        bottlePriceAtSale: Number(it.bottlePriceAtSale),
        unitCost: canViewProfit ? Number(it.unitCost) : 0,
        unitPrice: Number(it.unitPrice),
        subtotal: Number(it.subtotal),
        lineCostTotal: canViewProfit ? Number(it.lineCostTotal) : 0,
        lineProfit: canViewProfit ? Number(it.lineProfit) : 0,
      })),
    }));

    res.json({
      success: true,
      data: {
        metrics,
        periodMetrics,
        recentSales: formattedRecentSales,
      },
    });
  } catch (error: any) {
    console.error('Error fetching dashboard summary:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch dashboard summary' });
  }
});
