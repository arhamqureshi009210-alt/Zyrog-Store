import { Router, Request, Response } from 'express';
import { prisma } from '../../db/prisma';
import { authenticateUser, requireAdmin, requireStaffOrAdmin } from '../middleware/auth';

export const dashboardRouter = Router();

function roundMoney(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

// GET /api/dashboard/reports - ADMIN ONLY: Day, Month, Product & Size reports with COGS & Profit
dashboardRouter.get('/reports', authenticateUser, requireAdmin, async (req: Request, res: Response) => {
  try {
    const period = String(req.query.period || '30d');
    const now = new Date();
    let startDate: Date;

    if (period === '7d') {
      startDate = new Date(now.getTime() - 7 * 86_400_000);
    } else if (period === '30d') {
      startDate = new Date(now.getTime() - 30 * 86_400_000);
    } else if (period === '90d') {
      startDate = new Date(now.getTime() - 90 * 86_400_000);
    } else if (period === 'year') {
      startDate = new Date(now.getFullYear(), 0, 1);
    } else {
      startDate = new Date(2000, 0, 1);
    }

    const [posSales, onlineOrders, fragrances, bottles] = await Promise.all([
      prisma.sale.findMany({ include: { items: true } }),
      prisma.onlineOrder.findMany(),
      prisma.fragrance.findMany(),
      prisma.bottle.findMany(),
    ]);

    const fragMap = new Map<string, any>();
    for (const f of fragrances || []) fragMap.set(f.id, f);

    const bottleCostByMl = new Map<number, number>();
    for (const b of bottles || []) {
      const ml = Number(b.sizeMl);
      if (!bottleCostByMl.has(ml)) bottleCostByMl.set(ml, Number(b.cost) || 0);
    }

    const dayMap = new Map<string, { orders: number; revenue: number; cost: number; profit: number }>();
    const monthMap = new Map<string, { orders: number; revenue: number; cost: number; profit: number }>();
    const productMap = new Map<string, { quantity: number; mlTotal: number; revenue: number; cost: number; profit: number }>();
    const sizeMap = new Map<number, { quantity: number; revenue: number; cost: number; profit: number }>();

    let totalRevenue = 0;
    let totalCost = 0;
    let posOrdersCount = 0;
    let onlineOrdersCount = 0;

    const addBucket = (
      dateIso: string,
      revenue: number,
      cost: number
    ) => {
      const dayKey = dateIso.slice(0, 10);
      const monthKey = dateIso.slice(0, 7);
      const profit = roundMoney(revenue - cost);

      const d = dayMap.get(dayKey) || { orders: 0, revenue: 0, cost: 0, profit: 0 };
      d.orders += 1;
      d.revenue = roundMoney(d.revenue + revenue);
      d.cost = roundMoney(d.cost + cost);
      d.profit = roundMoney(d.profit + profit);
      dayMap.set(dayKey, d);

      const m = monthMap.get(monthKey) || { orders: 0, revenue: 0, cost: 0, profit: 0 };
      m.orders += 1;
      m.revenue = roundMoney(m.revenue + revenue);
      m.cost = roundMoney(m.cost + cost);
      m.profit = roundMoney(m.profit + profit);
      monthMap.set(monthKey, m);
    };

    const addItemStats = (
      name: string,
      mlSize: number,
      qty: number,
      revenue: number,
      cost: number
    ) => {
      const profit = roundMoney(revenue - cost);
      const p = productMap.get(name) || { quantity: 0, mlTotal: 0, revenue: 0, cost: 0, profit: 0 };
      p.quantity += qty;
      p.mlTotal += mlSize * qty;
      p.revenue = roundMoney(p.revenue + revenue);
      p.cost = roundMoney(p.cost + cost);
      p.profit = roundMoney(p.profit + profit);
      productMap.set(name, p);

      const s = sizeMap.get(mlSize) || { quantity: 0, revenue: 0, cost: 0, profit: 0 };
      s.quantity += qty;
      s.revenue = roundMoney(s.revenue + revenue);
      s.cost = roundMoney(s.cost + cost);
      s.profit = roundMoney(s.profit + profit);
      sizeMap.set(mlSize, s);
    };

    // Aggregate POS Sales
    for (const s of posSales || []) {
      if (s.status === 'Cancelled' || s.status === 'Refunded') continue;
      const createdAt = new Date(s.createdAt);
      if (isNaN(createdAt.getTime()) || createdAt < startDate) continue;

      posOrdersCount += 1;
      const rev = Number(s.grandTotal) || 0;
      const cost = Number(s.totalCost) || 0;
      totalRevenue = roundMoney(totalRevenue + rev);
      totalCost = roundMoney(totalCost + cost);
      addBucket(createdAt.toISOString(), rev, cost);

      for (const it of s.items || []) {
        const ml = Number(it.mlSize) || 18;
        const itemRev = Number(it.subtotal) || Number(it.unitPrice) || 0;
        const itemCost = Number(it.lineCostTotal) || Number(it.unitCost) || 0;
        addItemStats(it.fragranceName || 'Unknown', ml, 1, itemRev, itemCost);
      }
    }

    // Aggregate Online Orders (exclude Cancelled)
    for (const o of onlineOrders || []) {
      if (o.status === 'Cancelled') continue;
      const createdAt = new Date(o.createdAt);
      if (isNaN(createdAt.getTime()) || createdAt < startDate) continue;

      onlineOrdersCount += 1;
      const itemsRev = Number(o.subtotal) || 0;
      const discount = Number(o.discountAmount) || 0;
      const netOrderRev = Math.max(0, roundMoney(itemsRev - discount));

      let orderCost = 0;
      for (const it of o.items || []) {
        const qty = Number(it.quantity) || 1;
        const ml = Number(it.mlSize) || 18;
        const frag = it.fragranceId ? fragMap.get(it.fragranceId) : null;
        const oilCostPerMl = Number(frag?.costPerMl) || 16;
        const bCost = bottleCostByMl.get(ml) || 85;
        const lineCost = roundMoney((oilCostPerMl * ml + bCost) * qty);
        orderCost = roundMoney(orderCost + lineCost);

        const rawLineRev = Number(it.subtotal) || (Number(it.unitPrice) || 0) * qty;
        const lineRatio = itemsRev > 0 ? rawLineRev / itemsRev : 0;
        const netLineRev = roundMoney(netOrderRev * lineRatio);
        addItemStats(it.fragranceName || 'Unknown', ml, qty, netLineRev, lineCost);
      }

      totalRevenue = roundMoney(totalRevenue + netOrderRev);
      totalCost = roundMoney(totalCost + orderCost);
      addBucket(createdAt.toISOString(), netOrderRev, orderCost);
    }

    const totalProfit = roundMoney(totalRevenue - totalCost);
    const marginPercent = totalRevenue > 0 ? Math.round((totalProfit / totalRevenue) * 1000) / 10 : 0;

    res.json({
      success: true,
      data: {
        period,
        totals: {
          ordersCount: posOrdersCount + onlineOrdersCount,
          posOrdersCount,
          onlineOrdersCount,
          revenue: totalRevenue,
          cost: totalCost,
          profit: totalProfit,
          marginPercent,
        },
        byDay: Array.from(dayMap.entries())
          .map(([date, v]) => ({ date, ...v }))
          .sort((a, b) => b.date.localeCompare(a.date)),
        byMonth: Array.from(monthMap.entries())
          .map(([month, v]) => ({ month, ...v }))
          .sort((a, b) => b.month.localeCompare(a.month)),
        byProduct: Array.from(productMap.entries())
          .map(([name, v]) => ({ name, ...v }))
          .sort((a, b) => b.revenue - a.revenue),
        bySizeMl: Array.from(sizeMap.entries())
          .map(([mlSize, v]) => ({ mlSize, label: `${mlSize}ML`, ...v }))
          .sort((a, b) => a.mlSize - b.mlSize),
      },
    });
  } catch (error) {
    console.error('Error generating sales report:', error);
    res.status(500).json({ success: false, message: 'Failed to generate sales report.' });
  }
});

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
        fragranceCost: canViewProfit
          ? Number(it.fragranceCost ?? it.unitCost - it.bottleCostAtSale)
          : 0,
        fragrancePrice: Number(it.fragrancePrice ?? it.unitPrice - it.bottlePriceAtSale),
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
