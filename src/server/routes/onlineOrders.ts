import { Router, Request, Response } from 'express';
import { prisma } from '../../db/prisma';
import {
  authenticateUser,
  optionalAuthenticateUser,
  requireStaffOrAdmin,
  recordAuditLog,
} from '../middleware/auth';
import { realtimeHub } from '../realtimeHub';
import { DEFAULT_WEBSITE_CONFIG } from '../../data/officialCatalog';
import { OnlineOrderStatus } from '../../types/storefront';

export const onlineOrdersRouter = Router();

function roundMoney(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 7)}`;
}

// Helper to generate sequential WEB-000001 format
async function getNextWebOrderNumber(): Promise<string> {
  const existingOrders = (await prisma.onlineOrder.findMany()) || [];
  let maxNum = 0;
  for (const o of existingOrders) {
    if (o.orderNumber && o.orderNumber.startsWith('WEB-')) {
      const num = parseInt(o.orderNumber.replace('WEB-', ''), 10);
      if (!isNaN(num) && num > maxNum) {
        maxNum = num;
      }
    }
  }
  return `WEB-${String(maxNum + 1).padStart(6, '0')}`;
}

function maskPhone(phone: string): string {
  const s = String(phone || '');
  if (s.length <= 4) return '****';
  return `${'*'.repeat(Math.max(0, s.length - 4))}${s.slice(-4)}`;
}

// 1. GET /api/online-orders/stream - Authenticated Staff/Admin SSE stream (via fetch with Bearer token)
onlineOrdersRouter.get(
  '/stream',
  authenticateUser,
  requireStaffOrAdmin,
  (req: Request, res: Response) => {
    realtimeHub.addClient(res, 'staff', req.user?.id);
  }
);

// 2. GET /api/online-orders/my-orders - Authenticated CUSTOMER private orders ONLY
onlineOrdersRouter.get('/my-orders', authenticateUser, async (req: Request, res: Response) => {
  try {
    const uid = req.user!.id;
    const email = (req.user!.email || '').toLowerCase();
    const allOrders = await prisma.onlineOrder.findMany({ orderBy: { createdAt: 'desc' } });
    const mine = allOrders.filter(
      (o: any) =>
        o.customerUserId === uid ||
        (email && o.customerEmail && String(o.customerEmail).toLowerCase() === email)
    );
    res.json({ success: true, data: mine });
  } catch (err: any) {
    console.error('[My Orders Error]:', err);
    res.status(500).json({ success: false, message: 'Failed to load your orders.' });
  }
});

// 3. POST /api/online-orders - Public checkout placement (server-authoritative pricing, duplicate guard, stock check)
onlineOrdersRouter.post('/', optionalAuthenticateUser, async (req: Request, res: Response) => {
  try {
    const {
      customerName,
      customerPhone,
      customerEmail,
      shippingAddress,
      city,
      postalCode,
      paymentMethod,
      items,
      notes,
      idempotencyKey,
    } = req.body || {};

    if (!customerName?.trim() || !customerPhone?.trim() || !shippingAddress?.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Customer name, phone number, and complete delivery address are required.',
      });
    }

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Your shopping bag is empty.',
      });
    }

    // Duplicate order guard via idempotencyKey
    if (idempotencyKey && typeof idempotencyKey === 'string' && idempotencyKey.trim().length > 6) {
      const existingByKey = await prisma.onlineOrder.findFirst({
        where: { idempotencyKey: idempotencyKey.trim() },
      });
      if (existingByKey) {
        return res.status(200).json({
          success: true,
          duplicate: true,
          message: 'Order already received.',
          data: existingByKey,
        });
      }
    }

    const method: 'COD' | 'BANK_TRANSFER' =
      paymentMethod === 'BANK_TRANSFER' ? 'BANK_TRANSFER' : 'COD';

    // Load authoritative website config for shipping fee rules
    let shippingFeeCfg = DEFAULT_WEBSITE_CONFIG.shippingFeePkr;
    let freeShippingThreshold = DEFAULT_WEBSITE_CONFIG.freeShippingThresholdPkr;
    const cfgRec = await prisma.setting.findUnique({ where: { key: 'website_config' } });
    if (cfgRec?.value) {
      try {
        const parsed = JSON.parse(cfgRec.value);
        if (typeof parsed.shippingFeePkr === 'number') shippingFeeCfg = parsed.shippingFeePkr;
        if (typeof parsed.freeShippingThresholdPkr === 'number') {
          freeShippingThreshold = parsed.freeShippingThresholdPkr;
        }
      } catch {}
    }

    // Run stock verification & price resolution strictly on the server
    const allProducts = await prisma.storefrontProduct.findMany();
    const allFragrances = await prisma.fragrance.findMany();

    const productMap = new Map<string, any>();
    for (const p of allProducts) productMap.set(p.id, p);
    const fragranceMap = new Map<string, any>();
    for (const f of allFragrances) fragranceMap.set(f.id, f);

    // Aggregate ML demand per fragranceId to prevent overselling across multiple line items
    const mlDemand = new Map<string, number>();
    const preparedItems: any[] = [];
    let subtotal = 0;

    for (const rawItem of items) {
      const qty = Math.min(50, Math.max(1, parseInt(String(rawItem.quantity), 10) || 1));
      const mlSize = Number(rawItem.mlSize) || 18;
      const product = rawItem.productId ? productMap.get(rawItem.productId) : null;

      let fragranceId = product?.fragranceId || rawItem.fragranceId;
      let fragranceName = product?.name || rawItem.fragranceName || 'ZYROG Perfume';
      let authoritativePrice = 0;

      if (product) {
        if (product.isAvailable === false) {
          return res.status(400).json({
            success: false,
            message: `${product.name} is currently unavailable.`,
          });
        }
        const matchedSize = (product.sizes || []).find((s: any) => Number(s.ml) === mlSize);
        if (!matchedSize || matchedSize.isAvailable === false) {
          return res.status(400).json({
            success: false,
            message: `${product.name} (${mlSize}ML) is currently unavailable.`,
          });
        }
        authoritativePrice = roundMoney(Number(matchedSize.price));
      } else {
        const frag = fragranceMap.get(fragranceId);
        if (!frag) {
          return res.status(400).json({
            success: false,
            message: `Selected perfume could not be found in catalog.`,
          });
        }
        fragranceName = frag.name;
        authoritativePrice = roundMoney((Number(frag.pricePerMl) || 35) * mlSize);
      }

      if (authoritativePrice <= 0) {
        return res.status(400).json({
          success: false,
          message: `Invalid pricing for ${fragranceName} (${mlSize}ML).`,
        });
      }

      const fragRecord = fragranceId ? fragranceMap.get(fragranceId) : null;
      if (fragRecord) {
        const nextDemand = (mlDemand.get(fragRecord.id) || 0) + mlSize * qty;
        mlDemand.set(fragRecord.id, nextDemand);
      }

      const lineSubtotal = roundMoney(authoritativePrice * qty);
      subtotal = roundMoney(subtotal + lineSubtotal);

      preparedItems.push({
        id: generateId('item'),
        productId: product?.id || rawItem.productId || '',
        fragranceId: fragranceId || '',
        fragranceName,
        mlSize,
        quantity: qty,
        unitPrice: authoritativePrice,
        subtotal: lineSubtotal,
        imageUrl: product?.imageUrl || null,
      });
    }

    // Verify sufficient oil stock BEFORE committing order (prevents overselling)
    for (const [fragId, neededMl] of mlDemand.entries()) {
      const frag = fragranceMap.get(fragId);
      const availableMl = Number(frag?.stockMl) || 0;
      if (availableMl < neededMl) {
        return res.status(409).json({
          success: false,
          code: 'INSUFFICIENT_STOCK',
          message: `Insufficient stock for ${frag?.name || 'selected fragrance'}. Requested ${neededMl}ML, available ${availableMl}ML.`,
        });
      }
    }

    const shippingFee = subtotal >= freeShippingThreshold ? 0 : shippingFeeCfg;
    const grandTotal = roundMoney(subtotal + shippingFee);
    const orderNumber = await getNextWebOrderNumber();
    const now = new Date().toISOString();

    const orderDoc = {
      id: generateId('order'),
      orderNumber,
      idempotencyKey: idempotencyKey ? String(idempotencyKey).trim().slice(0, 128) : null,
      customerUserId: req.user?.id || null,
      customerName: String(customerName).trim().slice(0, 120),
      customerPhone: String(customerPhone).trim().slice(0, 40),
      customerEmail: customerEmail ? String(customerEmail).trim().toLowerCase().slice(0, 160) : null,
      shippingAddress: String(shippingAddress).trim().slice(0, 400),
      city: String(city || 'Pakistan').trim().slice(0, 80),
      postalCode: postalCode ? String(postalCode).trim().slice(0, 20) : null,
      status: 'Pending' as OnlineOrderStatus,
      paymentMethod: method,
      items: preparedItems,
      subtotal,
      shippingFee,
      grandTotal,
      notes: notes ? String(notes).trim().slice(0, 500) : null,
      source: 'online_store' as const,
      inventoryDeducted: true,
      inventoryRestored: false,
      statusHistory: [
        {
          status: 'Pending' as OnlineOrderStatus,
          updatedBy: 'Online Storefront',
          at: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    // Deduct stock & record inventory movements synchronously
    for (const [fragId, neededMl] of mlDemand.entries()) {
      const frag = fragranceMap.get(fragId);
      if (!frag) continue;
      const prevStock = Number(frag.stockMl) || 0;
      const newStock = roundMoney(Math.max(0, prevStock - neededMl));

      await prisma.fragrance.update({
        where: { id: fragId },
        data: { stockMl: newStock },
      });

      await prisma.inventoryTransaction.create({
        data: {
          itemType: 'fragrance',
          itemId: fragId,
          itemName: frag.name,
          movementType: 'sale',
          quantityChange: -neededMl,
          previousStock: prevStock,
          newStock,
          unit: 'ML',
          invoiceNumber: orderNumber,
          performedBy: 'Online Store',
          notes: `Online Order ${orderNumber} placed by ${orderDoc.customerName} (${neededMl} ML)`,
        },
      });
    }

    const created = await prisma.onlineOrder.create({ data: orderDoc });

    await recordAuditLog({
      userId: req.user?.id,
      username: req.user?.email || 'online-customer',
      action: 'ONLINE_ORDER_PLACED',
      entity: 'ONLINE_ORDER',
      entityId: created.id,
      newValue: { orderNumber: created.orderNumber, grandTotal: created.grandTotal, itemsCount: created.items.length },
      notes: `Online Order #${created.orderNumber} placed by ${created.customerName} (${method} Rs. ${created.grandTotal}).`,
      ipAddress: req.ip,
    });

    // Real-time push to every connected Staff/Admin POS session!
    realtimeHub.broadcastStaff('order:created', { order: created });
    // Notify public storefront clients of stock change (without leaking customer PII!)
    realtimeHub.broadcastPublic('inventory:updated', {
      updatedFragranceIds: Array.from(mlDemand.keys()),
    });

    res.status(201).json({
      success: true,
      message: 'Your ZYROG order has been placed successfully.',
      data: created,
    });
  } catch (error: any) {
    console.error('Error placing online order:', error);
    res.status(500).json({ success: false, message: 'Failed to place online order.' });
  }
});

// 4. GET /api/online-orders/track/:orderNumber - Public sanitized tracking (no full address/phone leak)
onlineOrdersRouter.get('/track/:orderNumber', optionalAuthenticateUser, async (req: Request, res: Response) => {
  try {
    const orderNumber = String(req.params.orderNumber || '').toUpperCase().trim();
    const phoneQuery = String(req.query.phone || '').replace(/\D/g, '');
    if (!orderNumber) {
      return res.status(400).json({ success: false, message: 'Order number is required.' });
    }

    const orders = await prisma.onlineOrder.findMany();
    const matched = orders.find((o: any) => String(o.orderNumber || '').toUpperCase() === orderNumber);

    if (!matched) {
      return res.status(404).json({
        success: false,
        message: `Order ${orderNumber} not found. Please verify your tracking reference.`,
      });
    }

    const isPrivileged =
      req.user?.role === 'ADMIN' ||
      req.user?.role === 'STAFF' ||
      (req.user?.id && matched.customerUserId && req.user.id === matched.customerUserId);

    const savedPhoneDigits = String(matched.customerPhone || '').replace(/\D/g, '');
    const phoneMatched =
      phoneQuery.length >= 4 && savedPhoneDigits.endsWith(phoneQuery.slice(-4));

    res.json({
      success: true,
      data: {
        orderNumber: matched.orderNumber,
        status: matched.status,
        customerName: matched.customerName,
        customerPhone: isPrivileged || phoneMatched ? matched.customerPhone : maskPhone(matched.customerPhone),
        city: matched.city,
        shippingAddress: isPrivileged || phoneMatched ? matched.shippingAddress : undefined,
        grandTotal: matched.grandTotal,
        subtotal: matched.subtotal,
        shippingFee: matched.shippingFee,
        paymentMethod: matched.paymentMethod,
        itemsCount: matched.items?.length || 0,
        items: (matched.items || []).map((i: any) => ({
          fragranceName: i.fragranceName,
          mlSize: i.mlSize,
          quantity: i.quantity,
          unitPrice: i.unitPrice,
          subtotal: i.subtotal,
        })),
        statusHistory: matched.statusHistory || [],
        createdAt: matched.createdAt,
        updatedAt: matched.updatedAt,
      },
    });
  } catch (error: any) {
    console.error('Error tracking online order:', error);
    res.status(500).json({ success: false, message: 'Failed to track order.' });
  }
});

// 5. GET /api/online-orders - Authenticated Staff/Admin order queue
onlineOrdersRouter.get(
  '/',
  authenticateUser,
  requireStaffOrAdmin,
  async (req: Request, res: Response) => {
    try {
      const status = req.query.status as string | undefined;
      const orders = await prisma.onlineOrder.findMany({ orderBy: { createdAt: 'desc' } });
      const filtered = status && status !== 'All' ? orders.filter((o: any) => o.status === status) : orders;
      res.json({ success: true, data: filtered });
    } catch (error: any) {
      console.error('Error fetching online orders:', error);
      res.status(500).json({ success: false, message: 'Failed to fetch online orders.' });
    }
  }
);

// 6. PATCH /api/online-orders/:id/status - Staff/Admin status updates (restores stock once on Cancel)
onlineOrdersRouter.patch(
  '/:id/status',
  authenticateUser,
  requireStaffOrAdmin,
  async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const { status } = req.body || {};

      const validStatuses: OnlineOrderStatus[] = [
        'Pending',
        'Confirmed',
        'Preparing',
        'Ready',
        'Shipped',
        'Delivered',
        'Cancelled',
      ];

      if (!validStatuses.includes(status)) {
        return res.status(400).json({
          success: false,
          message: `Invalid status. Must be one of: ${validStatuses.join(', ')}`,
        });
      }

      const existing = await prisma.onlineOrder.findUnique({ where: { id } });
      if (!existing) {
        return res.status(404).json({ success: false, message: 'Order not found.' });
      }

      const now = new Date().toISOString();
      const history = Array.isArray(existing.statusHistory) ? [...existing.statusHistory] : [];
      history.push({
        status,
        updatedBy: req.user?.fullName || req.user?.email || 'Staff',
        at: now,
      });

      let inventoryRestored = Boolean(existing.inventoryRestored);

      // Restore deducted oil stock automatically (once) when an order is cancelled
      if (status === 'Cancelled' && existing.inventoryDeducted && !inventoryRestored) {
        for (const it of existing.items || []) {
          if (!it.fragranceId) continue;
          const frag = await prisma.fragrance.findUnique({ where: { id: it.fragranceId } });
          if (!frag) continue;
          const restoreMl = roundMoney((Number(it.mlSize) || 0) * (Number(it.quantity) || 1));
          const prevStock = Number(frag.stockMl) || 0;
          const newStock = roundMoney(prevStock + restoreMl);

          await prisma.fragrance.update({
            where: { id: frag.id },
            data: { stockMl: newStock },
          });
          await prisma.inventoryTransaction.create({
            data: {
              itemType: 'fragrance',
              itemId: frag.id,
              itemName: frag.name,
              movementType: 'Return',
              quantityChange: restoreMl,
              previousStock: prevStock,
              newStock,
              unit: 'ML',
              invoiceNumber: existing.orderNumber,
              performedBy: `${req.user?.fullName || req.user?.email} (${req.user?.role})`,
              notes: `Stock restored from cancelled online order ${existing.orderNumber}`,
            },
          });
        }
        inventoryRestored = true;
      }

      const updated = await prisma.onlineOrder.update({
        where: { id },
        data: {
          status,
          statusHistory: history,
          inventoryRestored,
          updatedAt: now,
        },
      });

      await recordAuditLog({
        userId: req.user?.id,
        username: req.user?.email || 'staff',
        action: 'ONLINE_ORDER_STATUS_CHANGED',
        entity: 'ONLINE_ORDER',
        entityId: id,
        previousValue: { status: existing.status },
        newValue: { status },
        notes: `Order ${existing.orderNumber} status updated from '${existing.status}' to '${status}'.`,
        ipAddress: req.ip,
      });

      // Push real-time updates to POS/Admin and non-PII status update to customer tracker
      realtimeHub.broadcastStaff('order:updated', { order: updated });
      realtimeHub.broadcastPublic('order:status', {
        orderNumber: updated.orderNumber,
        status: updated.status,
        updatedAt: updated.updatedAt,
      });

      res.json({ success: true, data: updated });
    } catch (error: any) {
      console.error('Error updating online order status:', error);
      res.status(500).json({ success: false, message: 'Failed to update order status.' });
    }
  }
);
