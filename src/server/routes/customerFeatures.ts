import { Router, Request, Response } from 'express';
import { prisma } from '../../db/prisma';
import {
  authenticateUser,
  optionalAuthenticateUser,
  requireAdmin,
  recordAuditLog,
} from '../middleware/auth';
import { createDistributedRateLimiter } from '../middleware/rateLimit';
import {
  isSafeDocId,
  isValidEmail,
  isValidPhone,
  phonesMatchExact,
  sanitizeFiniteNumber,
  sanitizeMultilineText,
  sanitizePositiveInt,
  sanitizeText,
} from '../utils/validation';

export const discountsRouter = Router();
export const reviewsRouter = Router();
export const restockRouter = Router();

const publicDiscountLimiter = createDistributedRateLimiter({
  bucket: 'discount-validate',
  windowMs: 10 * 60 * 1000,
  maxRequests: 30,
  message: 'Too many discount code checks. Please wait a moment before trying again.',
});

const publicReviewLimiter = createDistributedRateLimiter({
  bucket: 'review-submit',
  windowMs: 15 * 60 * 1000,
  maxRequests: 10,
  message: 'Too many review submissions. Please wait a few minutes before submitting another review.',
});

const publicRestockLimiter = createDistributedRateLimiter({
  bucket: 'restock-alert',
  windowMs: 15 * 60 * 1000,
  maxRequests: 15,
  message: 'Too many restock notification requests. Please wait a moment.',
});

function roundMoney(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

// ============================================================================
// 1. DISCOUNT CODES (/api/discounts)
// ============================================================================

// POST /api/discounts/validate - Public preview of discount code against subtotal
discountsRouter.post('/validate', publicDiscountLimiter, async (req: Request, res: Response) => {
  try {
    const rawCode = sanitizeText(req.body?.code || '', 40).toUpperCase();
    const subtotal = sanitizeFiniteNumber(req.body?.subtotal, 0, 10_000_000);

    if (!rawCode) {
      return res.status(400).json({ success: false, message: 'Please enter a promo code.' });
    }
    if (subtotal === null) {
      return res.status(400).json({ success: false, message: 'Invalid order subtotal.' });
    }

    const allCodes = (await prisma.discountCode.findMany({ where: { isActive: true } })) || [];
    const matched = allCodes.find(
      (d: any) => String(d.code || '').toUpperCase().trim() === rawCode
    );

    if (!matched || matched.isActive === false) {
      return res.status(404).json({
        success: false,
        message: `Promo code "${rawCode}" is invalid or inactive.`,
      });
    }

    if (matched.expiresAt && new Date(matched.expiresAt).getTime() < Date.now()) {
      return res.status(400).json({
        success: false,
        message: `Promo code "${rawCode}" has expired.`,
      });
    }

    if (
      matched.maxUses !== null &&
      matched.maxUses !== undefined &&
      Number(matched.maxUses) > 0 &&
      Number(matched.usedCount || 0) >= Number(matched.maxUses)
    ) {
      return res.status(400).json({
        success: false,
        message: `Promo code "${rawCode}" has reached its maximum usage limit.`,
      });
    }

    const minOrderPkr = Number(matched.minOrderPkr) || 0;
    if (subtotal < minOrderPkr) {
      return res.status(400).json({
        success: false,
        message: `Promo code "${rawCode}" requires a minimum order of Rs. ${minOrderPkr.toLocaleString()}.`,
      });
    }

    let discountAmount = 0;
    if (matched.type === 'percent') {
      const pct = Math.min(100, Math.max(0, Number(matched.value) || 0));
      discountAmount = roundMoney((subtotal * pct) / 100);
    } else {
      discountAmount = roundMoney(Math.min(subtotal, Math.max(0, Number(matched.value) || 0)));
    }

    return res.json({
      success: true,
      data: {
        code: matched.code,
        type: matched.type === 'percent' ? 'percent' : 'fixed',
        value: Number(matched.value) || 0,
        minOrderPkr,
        discountAmount,
      },
    });
  } catch (err) {
    console.error('[Validate Discount Error]:', err);
    return res.status(500).json({ success: false, message: 'Failed to verify promo code.' });
  }
});

// GET /api/discounts - ADMIN ONLY
discountsRouter.get('/', authenticateUser, requireAdmin, async (_req: Request, res: Response) => {
  try {
    const list = (await prisma.discountCode.findMany({ orderBy: { createdAt: 'desc' } })) || [];
    res.json({ success: true, data: list });
  } catch (err) {
    console.error('[List Discounts Error]:', err);
    res.status(500).json({ success: false, message: 'Failed to load discount codes.' });
  }
});

// POST /api/discounts - ADMIN ONLY
discountsRouter.post('/', authenticateUser, requireAdmin, async (req: Request, res: Response) => {
  try {
    const code = sanitizeText(req.body?.code || '', 32).toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    const type: 'percent' | 'fixed' = req.body?.type === 'percent' ? 'percent' : 'fixed';
    const value = sanitizeFiniteNumber(req.body?.value, 1, type === 'percent' ? 95 : 1_000_000);
    const minOrderPkr = sanitizeFiniteNumber(req.body?.minOrderPkr ?? 0, 0, 1_000_000) ?? 0;
    const rawMaxUses = req.body?.maxUses;
    const maxUses =
      rawMaxUses === null || rawMaxUses === undefined || rawMaxUses === ''
        ? null
        : sanitizePositiveInt(rawMaxUses, 1, 1_000_000);
    const expiresAtRaw = sanitizeText(req.body?.expiresAt || '', 40);
    const expiresAt = expiresAtRaw && !isNaN(new Date(expiresAtRaw).getTime()) ? new Date(expiresAtRaw).toISOString() : null;
    const notes = sanitizeText(req.body?.notes || '', 200) || null;

    if (!code || code.length < 3) {
      return res.status(400).json({ success: false, message: 'Promo code must be 3–32 alphanumeric characters.' });
    }
    if (value === null) {
      return res.status(400).json({
        success: false,
        message: type === 'percent' ? 'Percentage must be between 1 and 95.' : 'Discount amount must be at least Rs. 1.',
      });
    }

    const existingAll = (await prisma.discountCode.findMany()) || [];
    if (existingAll.some((d: any) => String(d.code).toUpperCase() === code)) {
      return res.status(409).json({ success: false, message: `Promo code "${code}" already exists.` });
    }

    const created = await prisma.discountCode.create({
      data: {
        code,
        type,
        value,
        minOrderPkr,
        maxUses,
        usedCount: 0,
        expiresAt,
        isActive: req.body?.isActive !== false,
        notes,
      },
    });

    await recordAuditLog({
      userId: req.user?.id,
      username: req.user?.email || 'admin',
      action: 'DISCOUNT_CODE_CREATED',
      entity: 'DISCOUNT',
      entityId: created.id,
      newValue: { code: created.code, type: created.type, value: created.value, maxUses: created.maxUses },
      notes: `Discount code '${created.code}' created by Admin.`,
      ipAddress: req.ip,
    });

    res.status(201).json({ success: true, data: created });
  } catch (err) {
    console.error('[Create Discount Error]:', err);
    res.status(500).json({ success: false, message: 'Failed to create discount code.' });
  }
});

// PATCH /api/discounts/:id - ADMIN ONLY
discountsRouter.patch('/:id', authenticateUser, requireAdmin, async (req: Request, res: Response) => {
  try {
    const id = req.params.id;
    if (!isSafeDocId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid discount ID.' });
    }
    const existing = await prisma.discountCode.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Discount code not found.' });
    }

    const patch: Record<string, any> = {};
    if (req.body?.isActive !== undefined) patch.isActive = Boolean(req.body.isActive);
    if (req.body?.minOrderPkr !== undefined) {
      const m = sanitizeFiniteNumber(req.body.minOrderPkr, 0, 1_000_000);
      if (m !== null) patch.minOrderPkr = m;
    }
    if (req.body?.maxUses !== undefined) {
      patch.maxUses =
        req.body.maxUses === null || req.body.maxUses === ''
          ? null
          : sanitizePositiveInt(req.body.maxUses, 1, 1_000_000);
    }
    if (req.body?.expiresAt !== undefined) {
      const ex = sanitizeText(req.body.expiresAt || '', 40);
      patch.expiresAt = ex && !isNaN(new Date(ex).getTime()) ? new Date(ex).toISOString() : null;
    }
    if (req.body?.value !== undefined) {
      const maxVal = existing.type === 'percent' ? 95 : 1_000_000;
      const v = sanitizeFiniteNumber(req.body.value, 1, maxVal);
      if (v !== null) patch.value = v;
    }

    const updated = await prisma.discountCode.update({ where: { id }, data: patch });

    await recordAuditLog({
      userId: req.user?.id,
      username: req.user?.email || 'admin',
      action: 'DISCOUNT_CODE_UPDATED',
      entity: 'DISCOUNT',
      entityId: id,
      previousValue: { isActive: existing.isActive, value: existing.value },
      newValue: patch,
      notes: `Discount code '${existing.code}' updated by Admin.`,
      ipAddress: req.ip,
    });

    res.json({ success: true, data: updated });
  } catch (err) {
    console.error('[Update Discount Error]:', err);
    res.status(500).json({ success: false, message: 'Failed to update discount code.' });
  }
});

// DELETE /api/discounts/:id - ADMIN ONLY
discountsRouter.delete('/:id', authenticateUser, requireAdmin, async (req: Request, res: Response) => {
  try {
    const id = req.params.id;
    if (!isSafeDocId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid discount ID.' });
    }
    const existing = await prisma.discountCode.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Discount code not found.' });
    }
    await prisma.discountCode.delete({ where: { id } });

    await recordAuditLog({
      userId: req.user?.id,
      username: req.user?.email || 'admin',
      action: 'DISCOUNT_CODE_DELETED',
      entity: 'DISCOUNT',
      entityId: id,
      previousValue: { code: existing.code },
      notes: `Discount code '${existing.code}' deleted by Admin.`,
      ipAddress: req.ip,
    });

    res.json({ success: true, message: 'Discount code deleted.' });
  } catch (err) {
    console.error('[Delete Discount Error]:', err);
    res.status(500).json({ success: false, message: 'Failed to delete discount code.' });
  }
});

// ============================================================================
// 2. VERIFIED-BUYER REVIEWS (/api/reviews)
// ============================================================================

// GET /api/reviews/product/:productId - Public approved reviews ONLY (zero fake reviews)
reviewsRouter.get('/product/:productId', async (req: Request, res: Response) => {
  try {
    const productId = sanitizeText(req.params.productId, 80);
    if (!isSafeDocId(productId)) {
      return res.status(400).json({ success: false, message: 'Invalid product identifier.' });
    }

    const allReviews =
      (await prisma.review.findMany({
        where: { status: 'approved' },
        orderBy: { createdAt: 'desc' },
      })) || [];
    const approved = allReviews
      .filter((r: any) => r.productId === productId && r.status === 'approved')
      .map((r: any) => ({
        id: r.id,
        productId: r.productId,
        productName: r.productName,
        customerName: r.customerName,
        rating: Number(r.rating) || 5,
        title: r.title,
        comment: r.comment,
        verifiedChannel: r.verifiedChannel,
        status: r.status,
        createdAt: r.createdAt,
      }));

    const totalRating = approved.reduce((sum: number, r: any) => sum + Number(r.rating || 0), 0);
    const averageRating = approved.length > 0 ? Math.round((totalRating / approved.length) * 10) / 10 : 0;

    res.json({
      success: true,
      data: {
        reviews: approved,
        count: approved.length,
        averageRating,
      },
    });
  } catch (err) {
    console.error('[Get Product Reviews Error]:', err);
    res.status(500).json({ success: false, message: 'Failed to load verified reviews.' });
  }
});

// POST /api/reviews - Public verified-buyer review submission (goes to Admin moderation queue)
reviewsRouter.post('/', publicReviewLimiter, optionalAuthenticateUser, async (req: Request, res: Response) => {
  try {
    const productId = sanitizeText(req.body?.productId || '', 80);
    const customerName = sanitizeText(req.body?.customerName || '', 80);
    const orderReference = sanitizeText(req.body?.orderReference || '', 50).toUpperCase();
    const customerPhone = sanitizeText(req.body?.customerPhone || '', 40);
    const rating = sanitizePositiveInt(req.body?.rating, 1, 5);
    const title = sanitizeText(req.body?.title || '', 100);
    const comment = sanitizeMultilineText(req.body?.comment || '', 800);

    if (!isSafeDocId(productId)) {
      return res.status(400).json({ success: false, message: 'Valid product selection is required.' });
    }
    if (!customerName || customerName.length < 2) {
      return res.status(400).json({ success: false, message: 'Please enter your name.' });
    }
    if (!orderReference) {
      return res.status(400).json({
        success: false,
        message: 'Please enter your Order # (e.g. WEB-000001) or POS Invoice # (e.g. INV-...).',
      });
    }
    if (!isValidPhone(customerPhone)) {
      return res.status(400).json({
        success: false,
        message: 'Please enter the phone number used when placing your order.',
      });
    }
    if (!rating) {
      return res.status(400).json({ success: false, message: 'Rating must be between 1 and 5.' });
    }
    if (!comment || comment.length < 10) {
      return res.status(400).json({
        success: false,
        message: 'Please write at least 10 characters sharing your experience with the scent.',
      });
    }

    const product = await prisma.storefrontProduct.findUnique({ where: { id: productId } });
    if (!product) {
      return res.status(404).json({ success: false, message: 'Perfume not found.' });
    }

    // Verify authentic purchase against online orders OR POS sales with matching phone number
    let verifiedChannel: 'online_order' | 'pos_sale' | null = null;
    const onlineOrders = (await prisma.onlineOrder.findMany()) || [];
    const matchedOnline = onlineOrders.find(
      (o: any) =>
        String(o.orderNumber || '').toUpperCase().trim() === orderReference &&
        o.status !== 'Cancelled' &&
        phonesMatchExact(customerPhone, o.customerPhone) &&
        Array.isArray(o.items) &&
        o.items.some((i: any) => i.productId === productId || i.fragranceId === product.fragranceId)
    );

    if (matchedOnline) {
      verifiedChannel = 'online_order';
    } else {
      const sales = (await prisma.sale.findMany({ include: { items: true } })) || [];
      const matchedSale = sales.find(
        (s: any) =>
          String(s.invoiceNumber || '').toUpperCase().trim() === orderReference &&
          s.status !== 'Cancelled' &&
          phonesMatchExact(customerPhone, s.customerPhone) &&
          Array.isArray(s.items) &&
          s.items.some((i: any) => i.fragranceId === product.fragranceId)
      );
      if (matchedSale) {
        verifiedChannel = 'pos_sale';
      }
    }

    if (!verifiedChannel) {
      return res.status(403).json({
        success: false,
        message:
          'We could not match that Order / Invoice number and phone number with a completed purchase of this perfume.',
      });
    }

    // Prevent duplicate reviews for the same order + product
    const existingReviews = (await prisma.review.findMany()) || [];
    const duplicate = existingReviews.find(
      (r: any) =>
        r.productId === productId &&
        String(r.orderReference || '').toUpperCase() === orderReference
    );
    if (duplicate) {
      return res.status(409).json({
        success: false,
        message: 'A review has already been submitted for this perfume under that order.',
      });
    }

    const created = await prisma.review.create({
      data: {
        productId,
        productName: product.name,
        customerName,
        rating,
        title: title || `${rating}/5 Verified Review`,
        comment,
        orderReference,
        verifiedChannel,
        status: 'pending',
        moderatedAt: null,
        moderatedBy: null,
      },
    });

    return res.status(201).json({
      success: true,
      message: 'Thank you! Your verified review has been submitted and awaits boutique approval.',
      data: {
        id: created.id,
        status: created.status,
      },
    });
  } catch (err) {
    console.error('[Submit Review Error]:', err);
    return res.status(500).json({ success: false, message: 'Failed to submit review.' });
  }
});

// GET /api/reviews/admin - ADMIN ONLY: All reviews across statuses
reviewsRouter.get('/admin', authenticateUser, requireAdmin, async (_req: Request, res: Response) => {
  try {
    const list = (await prisma.review.findMany({ orderBy: { createdAt: 'desc' } })) || [];
    res.json({ success: true, data: list });
  } catch (err) {
    console.error('[Admin List Reviews Error]:', err);
    res.status(500).json({ success: false, message: 'Failed to load reviews queue.' });
  }
});

// PATCH /api/reviews/:id/moderate - ADMIN ONLY: Approve or reject review
reviewsRouter.patch('/:id/moderate', authenticateUser, requireAdmin, async (req: Request, res: Response) => {
  try {
    const id = req.params.id;
    const status = req.body?.status;
    if (!isSafeDocId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid review ID.' });
    }
    if (status !== 'approved' && status !== 'rejected') {
      return res.status(400).json({ success: false, message: 'Status must be approved or rejected.' });
    }

    const existing = await prisma.review.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Review not found.' });
    }

    const updated = await prisma.review.update({
      where: { id },
      data: {
        status,
        moderatedAt: new Date().toISOString(),
        moderatedBy: req.user?.email || 'admin',
      },
    });

    await recordAuditLog({
      userId: req.user?.id,
      username: req.user?.email || 'admin',
      action: status === 'approved' ? 'REVIEW_APPROVED' : 'REVIEW_REJECTED',
      entity: 'REVIEW',
      entityId: id,
      previousValue: { status: existing.status },
      newValue: { status },
      notes: `Review by '${existing.customerName}' on '${existing.productName}' marked '${status}'.`,
      ipAddress: req.ip,
    });

    res.json({ success: true, data: updated });
  } catch (err) {
    console.error('[Moderate Review Error]:', err);
    res.status(500).json({ success: false, message: 'Failed to update review status.' });
  }
});

// DELETE /api/reviews/:id - ADMIN ONLY
reviewsRouter.delete('/:id', authenticateUser, requireAdmin, async (req: Request, res: Response) => {
  try {
    const id = req.params.id;
    if (!isSafeDocId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid review ID.' });
    }
    const existing = await prisma.review.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Review not found.' });
    }
    await prisma.review.delete({ where: { id } });

    await recordAuditLog({
      userId: req.user?.id,
      username: req.user?.email || 'admin',
      action: 'REVIEW_DELETED',
      entity: 'REVIEW',
      entityId: id,
      previousValue: { productName: existing.productName, customerName: existing.customerName },
      notes: `Review deleted by Admin.`,
      ipAddress: req.ip,
    });

    res.json({ success: true, message: 'Review deleted.' });
  } catch (err) {
    console.error('[Delete Review Error]:', err);
    res.status(500).json({ success: false, message: 'Failed to delete review.' });
  }
});

// ============================================================================
// 3. BACK-IN-STOCK "NOTIFY ME" ALERTS (/api/restock-alerts)
// ============================================================================

// POST /api/restock-alerts - Public request with mandatory consent
restockRouter.post('/', publicRestockLimiter, async (req: Request, res: Response) => {
  try {
    const productId = sanitizeText(req.body?.productId || '', 80);
    const mlSize = sanitizePositiveInt(req.body?.mlSize, 1, 1000);
    const customerPhone = sanitizeText(req.body?.customerPhone || '', 40);
    const customerEmail = sanitizeText(req.body?.customerEmail || '', 160).toLowerCase();
    const consent = Boolean(req.body?.consent);

    if (!isSafeDocId(productId) || !mlSize) {
      return res.status(400).json({ success: false, message: 'Valid product and bottle volume are required.' });
    }
    if (!consent) {
      return res.status(400).json({
        success: false,
        message: 'Please confirm permission for ZYROG to notify you when this size returns in stock.',
      });
    }
    if (!customerPhone && !customerEmail) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid mobile number or email address.',
      });
    }
    if (customerPhone && !isValidPhone(customerPhone)) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid Pakistani mobile number (e.g. 0300 1234567).',
      });
    }
    if (customerEmail && !isValidEmail(customerEmail)) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid email address.',
      });
    }

    const product = await prisma.storefrontProduct.findUnique({ where: { id: productId } });
    if (!product) {
      return res.status(404).json({ success: false, message: 'Perfume not found.' });
    }

    const existing = (await prisma.restockAlert.findMany()) || [];
    const alreadyWaiting = existing.find(
      (a: any) =>
        a.productId === productId &&
        Number(a.mlSize) === mlSize &&
        a.status === 'waiting' &&
        ((customerEmail && a.customerEmail === customerEmail) ||
          (customerPhone && phonesMatchExact(customerPhone, a.customerPhone)))
    );

    if (alreadyWaiting) {
      return res.status(200).json({
        success: true,
        message: `You are already on the waitlist for ${product.name} (${mlSize}ML).`,
        data: { id: alreadyWaiting.id },
      });
    }

    const created = await prisma.restockAlert.create({
      data: {
        productId,
        productName: product.name,
        fragranceId: product.fragranceId || '',
        mlSize,
        customerPhone: customerPhone || null,
        customerEmail: customerEmail || null,
        consent: true,
        status: 'waiting',
        notifiedAt: null,
      },
    });

    res.status(201).json({
      success: true,
      message: `Saved! We will notify you as soon as ${product.name} (${mlSize}ML) is back in stock.`,
      data: { id: created.id },
    });
  } catch (err) {
    console.error('[Create Restock Alert Error]:', err);
    res.status(500).json({ success: false, message: 'Failed to save restock request.' });
  }
});

// GET /api/restock-alerts - ADMIN ONLY
restockRouter.get('/', authenticateUser, requireAdmin, async (_req: Request, res: Response) => {
  try {
    const list = (await prisma.restockAlert.findMany({ orderBy: { createdAt: 'desc' } })) || [];
    res.json({ success: true, data: list });
  } catch (err) {
    console.error('[List Restock Alerts Error]:', err);
    res.status(500).json({ success: false, message: 'Failed to load restock requests.' });
  }
});

// PATCH /api/restock-alerts/:id - ADMIN ONLY (Mark notified)
restockRouter.patch('/:id', authenticateUser, requireAdmin, async (req: Request, res: Response) => {
  try {
    const id = req.params.id;
    if (!isSafeDocId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid alert ID.' });
    }
    const existing = await prisma.restockAlert.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Restock alert not found.' });
    }

    const updated = await prisma.restockAlert.update({
      where: { id },
      data: {
        status: 'notified',
        notifiedAt: new Date().toISOString(),
      },
    });

    res.json({ success: true, data: updated });
  } catch (err) {
    console.error('[Mark Restock Notified Error]:', err);
    res.status(500).json({ success: false, message: 'Failed to update restock request.' });
  }
});
