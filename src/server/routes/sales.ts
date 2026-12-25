import { Router, Request, Response } from 'express';
import { prisma } from '../../db/prisma';
import { DEFAULT_LIQUID_STOCK, DEFAULT_ML_MIX_FORMULAS, resolveMixRatios } from '../../data/initialData';
import { LiquidStockState, MlMixFormula } from '../../types/pos';
import { authenticateUser, requireStaffOrAdmin, recordAuditLog } from '../middleware/auth';
import { createDistributedRateLimiter } from '../middleware/rateLimit';
import { isValidPhone, phonesMatchExact, sanitizeMultilineText, sanitizeText } from '../utils/validation';
import { realtimeHub } from '../realtimeHub';
import { syncStorefrontStockForFragrances } from '../utils/syncStorefrontStock';

export const salesRouter = Router();

const receiptVerifyRateLimiter = createDistributedRateLimiter({
  bucket: 'receipt-verify',
  windowMs: 10 * 60 * 1000,
  maxRequests: 30,
  message: 'Too many receipt verification attempts. Please wait a few minutes.',
});

const receiptClaimRateLimiter = createDistributedRateLimiter({
  bucket: 'receipt-claim',
  windowMs: 15 * 60 * 1000,
  maxRequests: 6,
  message: 'Too many claim submissions. Please wait 15 minutes before submitting another.',
});

function roundMoney(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

function normalizeInvoiceCode(raw: string): string {
  return String(raw || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function maskPhone(phone?: string | null): string | null {
  if (!phone) return null;
  const digits = String(phone).replace(/\D/g, '');
  if (digits.length < 4) return null;
  return `••••${digits.slice(-4)}`;
}

// Generate short clean invoice number (e.g. INV23213 -> URL /sale/inv23213)
async function getNextInvoiceNumber(): Promise<string> {
  const existing = (await prisma.sale.findMany({ select: { invoiceNumber: true } })) || [];
  const used = new Set(existing.map((s: any) => normalizeInvoiceCode(s.invoiceNumber)));
  let candidateNum = 10000 + existing.length + 1;
  while (used.has(`inv${candidateNum}`)) {
    candidateNum++;
  }
  return `INV${candidateNum}`;
}

async function findRecordByCode(rawCode: string): Promise<{
  kind: 'pos' | 'online';
  record: any;
} | null> {
  const target = normalizeInvoiceCode(rawCode);
  if (!target || target.length < 3 || target.length > 40) return null;

  const sales = (await prisma.sale.findMany({ include: { items: true } })) || [];
  const matchedSale = sales.find(
    (s: any) => normalizeInvoiceCode(s.invoiceNumber) === target || normalizeInvoiceCode(s.id) === target
  );
  if (matchedSale) {
    return { kind: 'pos', record: matchedSale };
  }

  const orders = (await prisma.onlineOrder.findMany()) || [];
  const matchedOrder = orders.find(
    (o: any) => normalizeInvoiceCode(o.orderNumber) === target || normalizeInvoiceCode(o.id) === target
  );
  if (matchedOrder) {
    return { kind: 'online', record: matchedOrder };
  }

  return null;
}

function computeReturnWindow(createdAtIso: string) {
  const createdMs = new Date(createdAtIso).getTime();
  const safeCreatedMs = Number.isFinite(createdMs) ? createdMs : Date.now();
  const expiresMs = safeCreatedMs + SEVEN_DAYS_MS;
  const nowMs = Date.now();
  const remainingMs = Math.max(0, expiresMs - nowMs);
  const daysElapsed = Math.max(0, Math.floor((nowMs - safeCreatedMs) / (24 * 60 * 60 * 1000)));
  const daysRemaining = remainingMs > 0 ? Math.ceil(remainingMs / (24 * 60 * 60 * 1000)) : 0;
  return {
    expiresAt: new Date(expiresMs).toISOString(),
    daysElapsed,
    daysRemaining,
    isWithinReturnWindow: nowMs <= expiresMs,
  };
}

// POST /api/sales - Process complete POS Sale (including Credit / Udhar & Oil+Liquid blending deductions)
salesRouter.post('/', authenticateUser, requireStaffOrAdmin, async (req: Request, res: Response) => {
  try {
    const {
      customerId,
      customerName,
      customerPhone,
      customerAddress,
      items,
      discountAmount = 0,
      paymentMethod = 'cash',
      tenderAmount = 0,
      notes,
      splitDetails,
    } = req.body;

    const staffName = req.user ? `${req.user.name} (${req.user.role})` : req.body.staffName || 'Staff';

    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, message: 'Cart items are required' });
    }

    const saleResult = await prisma.$transaction(async (tx) => {
      // 1. Load business settings, mix formulas & base liquid stock
      const [settingsRecord, formulasRecord, liquidRecord] = await Promise.all([
        tx.setting.findUnique({ where: { key: 'business_settings' } }),
        tx.setting.findUnique({ where: { key: 'ml_mix_formulas' } }),
        tx.setting.findUnique({ where: { key: 'liquid_stock' } }),
      ]);

      let settings: any = { invoicePrefix: 'INV-', taxEnabled: false, taxRatePercent: 0 };
      if (settingsRecord?.value) {
        try {
          settings = JSON.parse(settingsRecord.value);
        } catch {}
      }

      let mixFormulas: MlMixFormula[] = DEFAULT_ML_MIX_FORMULAS;
      if (formulasRecord?.value) {
        try {
          const parsed = JSON.parse(formulasRecord.value);
          if (Array.isArray(parsed) && parsed.length > 0) {
            mixFormulas = parsed;
          }
        } catch {}
      }

      let liquidStock: LiquidStockState = { ...DEFAULT_LIQUID_STOCK };
      if (liquidRecord?.value) {
        try {
          const parsed = JSON.parse(liquidRecord.value);
          liquidStock = {
            ...DEFAULT_LIQUID_STOCK,
            ...parsed,
            stockMl: Math.max(0, Number(parsed?.stockMl ?? DEFAULT_LIQUID_STOCK.stockMl) || 0),
            costPerMl: Math.max(0, Number(parsed?.costPerMl ?? DEFAULT_LIQUID_STOCK.costPerMl ?? 1.5) || 0),
            pricePerMl: Math.max(0, Number(parsed?.pricePerMl ?? DEFAULT_LIQUID_STOCK.pricePerMl ?? 5) || 0),
          };
        } catch {}
      }

      const liquidCostPerMl = roundMoney(Number(liquidStock.costPerMl ?? DEFAULT_LIQUID_STOCK.costPerMl ?? 1.5) || 0);
      const liquidPricePerMl = roundMoney(Number(liquidStock.pricePerMl ?? DEFAULT_LIQUID_STOCK.pricePerMl ?? 5) || 0);

      // 1b. Resolve customer record (mandatory for Credit / Udhar)
      let resolvedCustomerId: string | null = customerId || null;
      let resolvedCustomerName = customerName?.trim() || 'Walk-in Customer';
      let resolvedCustomerPhone = customerPhone?.trim() || null;
      let resolvedCustomerAddress = customerAddress?.trim() || null;

      if (paymentMethod === 'credit') {
        if (!resolvedCustomerId) {
          const cleanName = sanitizeText(customerName, 100);
          const cleanPhone = sanitizeText(customerPhone, 32);
          if (!cleanName || !isValidPhone(cleanPhone)) {
            throw new Error(
              'Please select or register a customer (Name & valid Phone) for Credit (Udhar) sales.'
            );
          }
          const existingCusts = (await tx.customer.findMany()) || [];
          const matchedCust = existingCusts.find((c: any) => phonesMatchExact(cleanPhone, c.phone));
          if (matchedCust) {
            resolvedCustomerId = matchedCust.id;
            resolvedCustomerName = matchedCust.name;
            resolvedCustomerPhone = matchedCust.phone;
            resolvedCustomerAddress = resolvedCustomerAddress || matchedCust.address || null;
          } else {
            const newCust = await tx.customer.create({
              data: {
                name: cleanName,
                phone: cleanPhone,
                address: resolvedCustomerAddress,
                totalOrdersCount: 0,
                totalSpent: 0,
                creditBalance: 0,
              },
            });
            resolvedCustomerId = newCust.id;
            resolvedCustomerName = newCust.name;
            resolvedCustomerPhone = newCust.phone;
          }
        } else {
          const foundCust = await tx.customer.findUnique({ where: { id: resolvedCustomerId } });
          if (!foundCust) {
            throw new Error('Selected customer account not found.');
          }
          resolvedCustomerName = foundCust.name;
          resolvedCustomerPhone = foundCust.phone;
          resolvedCustomerAddress = resolvedCustomerAddress || foundCust.address || null;
        }
      }

      // 2. Prepare and validate sale items with historical cost/price snapshots & oil/liquid ratios
      const preparedItems: any[] = [];
      let calculatedSubtotal = 0;
      let calculatedTotalCost = 0;
      let totalLiquidDeductionMl = 0;
      const oilDemandByFragrance = new Map<string, number>();

      for (const item of items) {
        const fragrance = await tx.fragrance.findUnique({ where: { id: item.fragranceId } });
        if (!fragrance) {
          throw new Error(`Fragrance with ID ${item.fragranceId} not found`);
        }

        let bottle: any = null;
        if (item.withBottle && item.bottleId) {
          bottle = await tx.bottle.findUnique({ where: { id: item.bottleId } });
          if (!bottle) {
            throw new Error(`Bottle with ID ${item.bottleId} not found`);
          }
        }

        const mlSize = Number(item.mlSize);
        const quantity = Math.max(1, parseInt(item.quantity, 10) || 1);
        const isStandaloneBottle = fragrance.id.startsWith('bottle-');
        const ratios = resolveMixRatios(mlSize, mixFormulas);

        const oilMlDeduction = isStandaloneBottle ? 0 : roundMoney(ratios.oilMl * quantity);
        const liquidMlDeduction = isStandaloneBottle ? 0 : roundMoney(ratios.liquidMl * quantity);

        if (!isStandaloneBottle && oilMlDeduction > 0) {
          const nextOilDemand = roundMoney((oilDemandByFragrance.get(fragrance.id) || 0) + oilMlDeduction);
          if (nextOilDemand > Number(fragrance.stockMl)) {
            throw new Error(
              `Insufficient oil stock for ${fragrance.name}: needs ${nextOilDemand} ML oil, available ${Number(fragrance.stockMl)} ML.`
            );
          }
          oilDemandByFragrance.set(fragrance.id, nextOilDemand);
        }

        totalLiquidDeductionMl = roundMoney(totalLiquidDeductionMl + liquidMlDeduction);

        // SNAPSHOT HISTORICAL VALUES DIRECTLY FROM MASTER AT TIME OF SALE
        const costPerMlAtSale = roundMoney(Number(fragrance.costPerMl) || 0);
        const pricePerMlAtSale = roundMoney(Number(fragrance.pricePerMl) || 0);
        const bottleCostAtSale = item.withBottle && bottle ? roundMoney(Number(bottle.cost) || 0) : 0;
        const bottlePriceAtSale = item.withBottle && bottle ? roundMoney(Number(bottle.price) || 0) : 0;

        const oilPricePerUnit = isStandaloneBottle
          ? 0
          : roundMoney(ratios.oilMl * pricePerMlAtSale);
        const oilCostPerUnit = isStandaloneBottle
          ? 0
          : roundMoney(ratios.oilMl * costPerMlAtSale);
        const liquidPricePerUnit = isStandaloneBottle
          ? 0
          : roundMoney(ratios.liquidMl * liquidPricePerMl);
        const liquidCostPerUnit = isStandaloneBottle
          ? 0
          : roundMoney(ratios.liquidMl * liquidCostPerMl);

        const fragrancePrice = roundMoney(oilPricePerUnit + liquidPricePerUnit);
        const fragranceCost = roundMoney(oilCostPerUnit + liquidCostPerUnit);

        // Combined Oil + Base Liquid (+ Bottle) calculations
        const unitPrice = roundMoney(fragrancePrice + bottlePriceAtSale);
        const unitCost = roundMoney(fragranceCost + bottleCostAtSale);
        const lineSubtotal = roundMoney(unitPrice * quantity);
        const lineCostTotal = roundMoney(unitCost * quantity);
        const lineProfit = roundMoney(lineSubtotal - lineCostTotal);

        calculatedSubtotal = roundMoney(calculatedSubtotal + lineSubtotal);
        calculatedTotalCost = roundMoney(calculatedTotalCost + lineCostTotal);

        preparedItems.push({
          fragranceId: fragrance.id,
          fragranceName: fragrance.name,
          mlSize,
          withBottle: Boolean(item.withBottle),
          bottleId: bottle?.id || null,
          bottleName: bottle?.name || null,
          costPerMlAtSale,
          pricePerMlAtSale,
          fragranceCost,
          fragrancePrice,
          bottleCostAtSale,
          bottlePriceAtSale,
          quantity,
          unitCost,
          unitPrice,
          subtotal: lineSubtotal,
          lineCostTotal,
          lineProfit,
          totalOilDeduction: oilMlDeduction,
          liquidMlDeduction,
          bottleDeduction: item.withBottle ? quantity : 0,
        });
      }

      if (totalLiquidDeductionMl > 0 && totalLiquidDeductionMl > Number(liquidStock.stockMl)) {
        throw new Error(
          `Insufficient base liquid stock: needs ${totalLiquidDeductionMl} ML, available ${Number(liquidStock.stockMl)} ML.`
        );
      }

      // 3. Tax and totals + Credit / Udhar calculation
      const discount = roundMoney(Math.min(calculatedSubtotal, Number(discountAmount) || 0));
      const taxableAmount = Math.max(0, roundMoney(calculatedSubtotal - discount));
      const taxRate = settings.taxEnabled ? roundMoney(Number(settings.taxRatePercent) || 0) : 0;
      const taxAmount = settings.taxEnabled ? roundMoney(taxableAmount * (taxRate / 100)) : 0;
      const grandTotal = roundMoney(taxableAmount + taxAmount);
      const grossProfit = roundMoney(taxableAmount - calculatedTotalCost);

      let tender = 0;
      let changeDue = 0;
      let paidAmount = grandTotal;
      let creditAmount = 0;
      let paymentStatus: 'paid' | 'partial' | 'unpaid' = 'paid';

      if (paymentMethod === 'credit') {
        paidAmount = roundMoney(Math.min(grandTotal, Math.max(0, Number(tenderAmount) || 0)));
        creditAmount = roundMoney(Math.max(0, grandTotal - paidAmount));
        paymentStatus = creditAmount <= 0 ? 'paid' : paidAmount > 0 ? 'partial' : 'unpaid';
        tender = paidAmount;
        changeDue = 0;
      } else {
        tender = Math.max(grandTotal, Number(tenderAmount) || grandTotal);
        changeDue = roundMoney(Math.max(0, tender - grandTotal));
      }

      // 4. Generate short unique invoice number (e.g. INV10009)
      const invoiceNumber = await getNextInvoiceNumber();

      // 5. Create Sale record (Customer receipt carries ONLY standard bottle/ml info, never internal mix ratios)
      const createdSale = await tx.sale.create({
        data: {
          invoiceNumber,
          subtotal: calculatedSubtotal,
          totalCost: calculatedTotalCost,
          discountAmount: discount,
          taxRatePercent: taxRate,
          taxAmount,
          grandTotal,
          grossProfit,
          paymentMethod,
          tenderAmount: tender,
          changeDue,
          paidAmount,
          creditAmount,
          paymentStatus,
          splitDetails: splitDetails ? JSON.stringify(splitDetails) : null,
          notes: notes?.trim() || null,
          staffName,
          customerId: resolvedCustomerId,
          customerName: resolvedCustomerName,
          customerPhone: resolvedCustomerPhone,
          customerAddress: resolvedCustomerAddress,
          items: {
            create: preparedItems.map((pi) => ({
              fragranceId: pi.fragranceId,
              fragranceName: pi.fragranceName,
              mlSize: pi.mlSize,
              withBottle: pi.withBottle,
              bottleId: pi.bottleId,
              bottleName: pi.bottleName,
              costPerMlAtSale: pi.costPerMlAtSale,
              pricePerMlAtSale: pi.pricePerMlAtSale,
              fragranceCost: pi.fragranceCost,
              fragrancePrice: pi.fragrancePrice,
              bottleCostAtSale: pi.bottleCostAtSale,
              bottlePriceAtSale: pi.bottlePriceAtSale,
              quantity: pi.quantity,
              unitCost: pi.unitCost,
              unitPrice: pi.unitPrice,
              subtotal: pi.subtotal,
              lineCostTotal: pi.lineCostTotal,
              lineProfit: pi.lineProfit,
            })),
          },
        },
        include: {
          items: true,
          customer: true,
        },
      });

      // 6. Reduce Fragrance Oil, Base Liquid, and Bottle inventory
      for (const pi of preparedItems) {
        if (pi.totalOilDeduction > 0) {
          const currentFrag = await tx.fragrance.findUnique({ where: { id: pi.fragranceId } });
          if (currentFrag) {
            const prevMl = Number(currentFrag.stockMl);
            const newMl = roundMoney(Math.max(0, prevMl - pi.totalOilDeduction));

            await tx.fragrance.update({
              where: { id: pi.fragranceId },
              data: { stockMl: newMl },
            });

            await tx.inventoryTransaction.create({
              data: {
                itemType: 'fragrance',
                itemId: pi.fragranceId,
                itemName: pi.fragranceName,
                movementType: 'sale',
                quantityChange: -pi.totalOilDeduction,
                previousStock: prevMl,
                newStock: newMl,
                unit: 'ML',
                saleId: createdSale.id,
                invoiceNumber: createdSale.invoiceNumber,
                performedBy: staffName,
                notes: `POS Sale ${createdSale.invoiceNumber} (${pi.mlSize}ML x ${pi.quantity} — ${pi.totalOilDeduction}ML oil)`,
              },
            });
          }
        }

        if (pi.withBottle && pi.bottleId) {
          const currentBottle = await tx.bottle.findUnique({ where: { id: pi.bottleId } });
          if (currentBottle) {
            const prevPieces = currentBottle.stockPieces;
            const newPieces = Math.max(0, prevPieces - pi.bottleDeduction);

            await tx.bottle.update({
              where: { id: pi.bottleId },
              data: { stockPieces: newPieces },
            });

            await tx.inventoryTransaction.create({
              data: {
                itemType: 'bottle',
                itemId: pi.bottleId,
                itemName: pi.bottleName || currentBottle.name,
                movementType: 'sale',
                quantityChange: -pi.bottleDeduction,
                previousStock: prevPieces,
                newStock: newPieces,
                unit: 'Pieces',
                saleId: createdSale.id,
                invoiceNumber: createdSale.invoiceNumber,
                performedBy: staffName,
                notes: `POS Sale ${createdSale.invoiceNumber} (${pi.bottleDeduction} bottle(s))`,
              },
            });
          }
        }
      }

      // 6b. Deduct Base Liquid (solvent) used for bottled mixtures
      if (totalLiquidDeductionMl > 0) {
        const prevLiquidMl = Number(liquidStock.stockMl) || 0;
        const newLiquidMl = roundMoney(Math.max(0, prevLiquidMl - totalLiquidDeductionMl));
        const updatedLiquid: LiquidStockState = {
          ...liquidStock,
          stockMl: newLiquidMl,
          updatedAt: new Date().toISOString(),
        };

        await tx.setting.upsert({
          where: { key: 'liquid_stock' },
          update: { value: JSON.stringify(updatedLiquid) },
          create: { key: 'liquid_stock', value: JSON.stringify(updatedLiquid) },
        });

        await tx.inventoryTransaction.create({
          data: {
            itemType: 'liquid',
            itemId: liquidStock.id,
            itemName: liquidStock.name,
            movementType: 'sale',
            quantityChange: -totalLiquidDeductionMl,
            previousStock: prevLiquidMl,
            newStock: newLiquidMl,
            unit: 'ML',
            saleId: createdSale.id,
            invoiceNumber: createdSale.invoiceNumber,
            performedBy: staffName,
            notes: `POS Sale ${createdSale.invoiceNumber} base liquid blend (-${totalLiquidDeductionMl} ML)`,
          },
        });
      }

      // 7. Update Customer history & Udhar creditBalance if assigned
      if (resolvedCustomerId) {
        const existingCust = await tx.customer.findUnique({ where: { id: resolvedCustomerId } });
        const currentOrders = Number(existingCust?.totalOrdersCount) || 0;
        const currentSpent = Number(existingCust?.totalSpent) || 0;
        const currentCredit = Number(existingCust?.creditBalance) || 0;
        await tx.customer.update({
          where: { id: resolvedCustomerId },
          data: {
            totalOrdersCount: currentOrders + 1,
            totalSpent: roundMoney(currentSpent + grandTotal),
            creditBalance: roundMoney(currentCredit + creditAmount),
          },
        });
      }

      return createdSale;
    });

    await recordAuditLog({
      userId: req.user?.id,
      username: req.user?.username || 'staff',
      action: paymentMethod === 'credit' ? 'CREDIT_SALE_COMPLETED' : 'SALE_COMPLETED',
      entity: 'SALE',
      entityId: saleResult.id,
      newValue: {
        invoiceNumber: saleResult.invoiceNumber,
        grandTotal: Number(saleResult.grandTotal),
        creditAmount: Number((saleResult as any).creditAmount || 0),
      },
      notes: `POS Sale ${saleResult.invoiceNumber} (${paymentMethod}) Rs ${saleResult.grandTotal} by ${staffName}.`,
      ipAddress: req.ip,
    });

    const formatted = {
      ...saleResult,
      subtotal: Number(saleResult.subtotal),
      totalCost: Number(saleResult.totalCost),
      discountAmount: Number(saleResult.discountAmount),
      taxRatePercent: Number(saleResult.taxRatePercent),
      taxAmount: Number(saleResult.taxAmount),
      grandTotal: Number(saleResult.grandTotal),
      grossProfit: Number(saleResult.grossProfit),
      tenderAmount: Number(saleResult.tenderAmount),
      changeDue: Number(saleResult.changeDue),
      paidAmount: Number((saleResult as any).paidAmount ?? saleResult.grandTotal),
      creditAmount: Number((saleResult as any).creditAmount ?? 0),
      paymentStatus: (saleResult as any).paymentStatus || 'paid',
      splitDetails: saleResult.splitDetails ? JSON.parse(saleResult.splitDetails) : undefined,
      items: saleResult.items.map((it) => ({
        ...it,
        mlSize: Number(it.mlSize),
        costPerMlAtSale: Number(it.costPerMlAtSale),
        pricePerMlAtSale: Number(it.pricePerMlAtSale),
        fragranceCost: Number(it.fragranceCost ?? it.unitCost - it.bottleCostAtSale),
        fragrancePrice: Number(it.fragrancePrice ?? it.unitPrice - it.bottlePriceAtSale),
        bottleCostAtSale: Number(it.bottleCostAtSale),
        bottlePriceAtSale: Number(it.bottlePriceAtSale),
        unitCost: Number(it.unitCost),
        unitPrice: Number(it.unitPrice),
        subtotal: Number(it.subtotal),
        lineCostTotal: Number(it.lineCostTotal),
        lineProfit: Number(it.lineProfit),
      })),
    };

    const updatedFragranceIds: string[] = Array.from(
      new Set<string>(
        (saleResult.items || [])
          .map((it: any) => String(it.fragranceId || ''))
          .filter(Boolean)
      )
    );
    if (updatedFragranceIds.length > 0) {
      await syncStorefrontStockForFragrances(updatedFragranceIds);
    }
    realtimeHub.broadcastPublic('inventory:updated', { updatedFragranceIds });
    realtimeHub.broadcastStaff('inventory:updated', {
      reason: 'pos_sale',
      invoiceNumber: saleResult.invoiceNumber,
      updatedFragranceIds,
    });

    res.status(201).json({ success: true, data: formatted });
  } catch (error: any) {
    console.error('Error completing POS sale:', error);
    res.status(400).json({ success: false, message: error.message || 'Failed to complete sale' });
  }
});

// GET /api/sales - List recent sales (Authenticated, Role-redacted financials)
salesRouter.get('/', authenticateUser, requireStaffOrAdmin, async (req: Request, res: Response) => {
  try {
    const canViewCostAndProfit = req.user?.role === 'ADMIN';
    const limit = Math.min(100, parseInt(req.query.limit as string, 10) || 50);
    const sales = await prisma.sale.findMany({
      orderBy: { createdAt: 'desc' },
      take: limit,
      include: {
        items: true,
        customer: true,
      },
    });

    const formatted = sales.map((sale) => ({
      ...sale,
      subtotal: Number(sale.subtotal),
      totalCost: canViewCostAndProfit ? Number(sale.totalCost) : 0,
      discountAmount: Number(sale.discountAmount),
      taxRatePercent: Number(sale.taxRatePercent),
      taxAmount: Number(sale.taxAmount),
      grandTotal: Number(sale.grandTotal),
      grossProfit: canViewCostAndProfit ? Number(sale.grossProfit) : 0,
      tenderAmount: Number(sale.tenderAmount),
      changeDue: Number(sale.changeDue),
      paidAmount: Number((sale as any).paidAmount ?? sale.grandTotal),
      creditAmount: Number((sale as any).creditAmount ?? 0),
      paymentStatus: (sale as any).paymentStatus || 'paid',
      splitDetails: sale.splitDetails ? JSON.parse(sale.splitDetails) : undefined,
      items: sale.items.map((it) => ({
        ...it,
        mlSize: Number(it.mlSize),
        costPerMlAtSale: canViewCostAndProfit ? Number(it.costPerMlAtSale) : 0,
        pricePerMlAtSale: Number(it.pricePerMlAtSale),
        fragranceCost: canViewCostAndProfit
          ? Number(it.fragranceCost ?? it.unitCost - it.bottleCostAtSale)
          : 0,
        fragrancePrice: Number(it.fragrancePrice ?? it.unitPrice - it.bottlePriceAtSale),
        bottleCostAtSale: canViewCostAndProfit ? Number(it.bottleCostAtSale) : 0,
        bottlePriceAtSale: Number(it.bottlePriceAtSale),
        unitCost: canViewCostAndProfit ? Number(it.unitCost) : 0,
        unitPrice: Number(it.unitPrice),
        subtotal: Number(it.subtotal),
        lineCostTotal: canViewCostAndProfit ? Number(it.lineCostTotal) : 0,
        lineProfit: canViewCostAndProfit ? Number(it.lineProfit) : 0,
      })),
    }));

    res.json({ success: true, data: formatted });
  } catch (error: any) {
    console.error('Error fetching sales:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch sales' });
  }
});

// GET /api/sales/claims - List customer return/exchange/complaint claims (Staff/Admin)
salesRouter.get('/claims', authenticateUser, requireStaffOrAdmin, async (_req: Request, res: Response) => {
  try {
    const claims = (await prisma.saleClaim.findMany({ orderBy: { createdAt: 'desc' } })) || [];
    res.json({ success: true, data: claims });
  } catch (error: any) {
    console.error('Error fetching sale claims:', error);
    res.status(500).json({ success: false, message: 'Failed to load claims' });
  }
});

// PATCH /api/sales/claims/:id - Update claim status (Staff/Admin)
salesRouter.patch('/claims/:id', authenticateUser, requireStaffOrAdmin, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { status, staffNotes } = req.body || {};
    const allowedStatuses = ['Open', 'In Review', 'Approved', 'Resolved', 'Rejected'];
    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid claim status.' });
    }
    const existing = await prisma.saleClaim.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Claim not found.' });
    }
    const updated = await prisma.saleClaim.update({
      where: { id },
      data: {
        status,
        staffNotes: staffNotes !== undefined ? String(staffNotes).trim().slice(0, 500) : existing.staffNotes,
        resolvedBy: req.user?.fullName || req.user?.name || req.user?.username || 'Staff',
      },
    });
    await recordAuditLog({
      userId: req.user?.id,
      username: req.user?.username || 'staff',
      action: 'SALE_CLAIM_UPDATED',
      entity: 'SALE_CLAIM',
      entityId: id,
      newValue: { status, invoiceNumber: existing.invoiceNumber },
      notes: `Claim ${existing.ticketNumber} updated to ${status}.`,
      ipAddress: req.ip,
    });
    res.json({ success: true, data: updated });
  } catch (error: any) {
    console.error('Error updating claim:', error);
    res.status(500).json({ success: false, message: 'Failed to update claim' });
  }
});

// GET /api/sales/verify/:code - Public non-PII receipt verification for QR scan (/sale/:code)
salesRouter.get('/verify/:code', receiptVerifyRateLimiter, async (req: Request, res: Response) => {
  try {
    const code = String(req.params.code || '').trim();
    const matched = await findRecordByCode(code);
    if (!matched) {
      return res.status(404).json({
        success: false,
        message: 'Receipt not found. Please check the invoice code printed on your ZYROG slip.',
      });
    }

    const { kind, record } = matched;
    const invoiceNumber = kind === 'pos' ? record.invoiceNumber : record.orderNumber;
    const shortCode = normalizeInvoiceCode(invoiceNumber);
    const createdAt = record.createdAt || new Date().toISOString();
    const windowInfo = computeReturnWindow(createdAt);

    const settingsRec = await prisma.setting.findUnique({ where: { key: 'business_settings' } });
    let storeName = 'ZYROG';
    let storePhone = '+92 300 1234567';
    let returnPolicy = 'Unopened bottles can be exchanged or returned within 7 days with your original verified receipt.';
    if (settingsRec?.value) {
      try {
        const parsed = JSON.parse(settingsRec.value);
        if (parsed.businessName) storeName = parsed.businessName;
        if (parsed.phone) storePhone = parsed.phone;
        if (parsed.returnPolicyMessage) returnPolicy = parsed.returnPolicyMessage;
      } catch {}
    }

    const allClaims = (await prisma.saleClaim.findMany({ orderBy: { createdAt: 'desc' } })) || [];
    const matchingClaims = allClaims
      .filter((c: any) => normalizeInvoiceCode(c.invoiceNumber) === shortCode)
      .map((c: any) => ({
        id: c.id,
        ticketNumber: c.ticketNumber,
        type: c.type,
        reason: c.reason,
        status: c.status,
        createdAt: c.createdAt,
        staffNotes: c.staffNotes || null,
      }));

    const items = (record.items || []).map((it: any) => ({
      name: it.fragranceName || 'ZYROG Fragrance',
      mlSize: Number(it.mlSize) || 0,
      quantity: Number(it.quantity) || 1,
      unitPrice: Number(it.unitPrice) || 0,
      subtotal: Number(it.subtotal) || 0,
      bottleLabel: kind === 'pos' ? (it.withBottle ? it.bottleName || `${it.mlSize}ML Flacon` : 'Oil Refill') : `${it.mlSize}ML Flacon`,
    }));

    const customerDisplay = record.customerName
      ? String(record.customerName).split(' ')[0]
      : 'Valued Client';

    res.json({
      success: true,
      data: {
        verified: true,
        source: kind === 'pos' ? 'In-Store Boutique POS' : 'Official Online Store',
        invoiceNumber,
        shortCode,
        storeName,
        storePhone,
        returnPolicy,
        customerFirstName: customerDisplay,
        phoneHint: maskPhone(record.customerPhone),
        createdAt,
        status: record.status || 'completed',
        paymentMethod: String(record.paymentMethod || 'cash').toUpperCase(),
        subtotal: Number(record.subtotal) || 0,
        discountAmount: Number(record.discountAmount) || 0,
        taxAmount: Number(record.taxAmount) || 0,
        grandTotal: Number(record.grandTotal) || 0,
        items,
        ...windowInfo,
        claims: matchingClaims,
      },
    });
  } catch (error: any) {
    console.error('Error verifying receipt:', error);
    res.status(500).json({ success: false, message: 'Unable to verify receipt right now.' });
  }
});

// POST /api/sales/verify/:code/claim - Public 7-day return / exchange / complaint request
salesRouter.post('/verify/:code/claim', receiptClaimRateLimiter, async (req: Request, res: Response) => {
  try {
    const code = sanitizeText(req.params.code, 40);
    const matched = await findRecordByCode(code);
    if (!matched) {
      return res.status(404).json({ success: false, message: 'Verified receipt not found.' });
    }

    const invoiceNumber = matched.kind === 'pos' ? matched.record.invoiceNumber : matched.record.orderNumber;
    const windowInfo = computeReturnWindow(matched.record.createdAt || new Date().toISOString());

    if (!windowInfo.isWithinReturnWindow) {
      return res.status(400).json({
        success: false,
        message: 'The 7-day return & complaint window for this purchase has expired. Please reach out to Support for further assistance.',
      });
    }

    const rawType = sanitizeText(req.body?.type, 20).toLowerCase();
    const type = ['return', 'exchange', 'complaint'].includes(rawType) ? rawType : null;
    const reason = sanitizeText(req.body?.reason, 140);
    const message = sanitizeMultilineText(req.body?.message, 1000);
    const contactPhone = sanitizeText(req.body?.contactPhone, 32);

    if (!type) {
      return res.status(400).json({ success: false, message: 'Please choose Return, Exchange, or Complaint.' });
    }
    if (!reason || reason.length < 3) {
      return res.status(400).json({ success: false, message: 'Please select or enter a brief reason.' });
    }
    if (!message || message.length < 10) {
      return res.status(400).json({ success: false, message: 'Please describe your issue in at least 10 characters.' });
    }
    if (!isValidPhone(contactPhone)) {
      return res.status(400).json({ success: false, message: 'Please enter a valid contact phone number (e.g. 03XX XXXXXXX).' });
    }

    const existingCount = await prisma.saleClaim.count();
    const ticketNumber = `CLM-${1001 + existingCount}`;

    const created = await prisma.saleClaim.create({
      data: {
        ticketNumber,
        invoiceNumber,
        shortCode: normalizeInvoiceCode(invoiceNumber),
        saleSource: matched.kind,
        type,
        reason,
        message,
        contactPhone,
        customerName: matched.record.customerName || 'Customer',
        status: 'Open',
        staffNotes: null,
        resolvedBy: null,
      },
    });

    res.status(201).json({
      success: true,
      message: 'Your request has been logged with our boutique care team.',
      data: {
        id: created.id,
        ticketNumber: created.ticketNumber,
        type: created.type,
        reason: created.reason,
        status: created.status,
        createdAt: created.createdAt,
      },
    });
  } catch (error: any) {
    console.error('Error creating sale claim:', error);
    res.status(500).json({ success: false, message: 'Failed to submit request.' });
  }
});

// GET /api/sales/:id - Retrieve sale details (Authenticated, Role-redacted financials)
salesRouter.get('/:id', authenticateUser, requireStaffOrAdmin, async (req: Request, res: Response) => {
  try {
    const canViewCostAndProfit = req.user?.role === 'ADMIN';
    const { id } = req.params;
    const sale = await prisma.sale.findFirst({
      where: {
        OR: [{ id }, { invoiceNumber: id }],
      },
      include: {
        items: true,
        customer: true,
      },
    });

    if (!sale) {
      return res.status(404).json({ success: false, message: 'Sale not found' });
    }

    const formatted = {
      ...sale,
      subtotal: Number(sale.subtotal),
      totalCost: canViewCostAndProfit ? Number(sale.totalCost) : 0,
      discountAmount: Number(sale.discountAmount),
      taxRatePercent: Number(sale.taxRatePercent),
      taxAmount: Number(sale.taxAmount),
      grandTotal: Number(sale.grandTotal),
      grossProfit: canViewCostAndProfit ? Number(sale.grossProfit) : 0,
      tenderAmount: Number(sale.tenderAmount),
      changeDue: Number(sale.changeDue),
      paidAmount: Number((sale as any).paidAmount ?? sale.grandTotal),
      creditAmount: Number((sale as any).creditAmount ?? 0),
      paymentStatus: (sale as any).paymentStatus || 'paid',
      splitDetails: sale.splitDetails ? JSON.parse(sale.splitDetails) : undefined,
      items: sale.items.map((it) => ({
        ...it,
        mlSize: Number(it.mlSize),
        costPerMlAtSale: canViewCostAndProfit ? Number(it.costPerMlAtSale) : 0,
        pricePerMlAtSale: Number(it.pricePerMlAtSale),
        fragranceCost: canViewCostAndProfit
          ? Number(it.fragranceCost ?? it.unitCost - it.bottleCostAtSale)
          : 0,
        fragrancePrice: Number(it.fragrancePrice ?? it.unitPrice - it.bottlePriceAtSale),
        bottleCostAtSale: canViewCostAndProfit ? Number(it.bottleCostAtSale) : 0,
        bottlePriceAtSale: Number(it.bottlePriceAtSale),
        unitCost: canViewCostAndProfit ? Number(it.unitCost) : 0,
        unitPrice: Number(it.unitPrice),
        subtotal: Number(it.subtotal),
        lineCostTotal: canViewCostAndProfit ? Number(it.lineCostTotal) : 0,
        lineProfit: canViewCostAndProfit ? Number(it.lineProfit) : 0,
      })),
    };

    res.json({ success: true, data: formatted });
  } catch (error: any) {
    console.error('Error fetching sale details:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch sale details' });
  }
});
