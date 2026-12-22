import React, { useState, useRef } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Minus,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Banknote,
  Building2,
  Loader2,
  ShoppingBag,
  ShieldCheck,
  Gift,
  Tag,
  Copy,
  Check,
  MessageCircle,
} from 'lucide-react';
import { StoreCartItem, WebsiteConfig, OnlineOrder, DiscountValidationResult } from '../../types/storefront';
import { onlineOrdersApi } from '../../api/onlineOrders';
import { customerFeaturesApi } from '../../api/customerFeatures';
import { AuthUser } from '../../api/auth';
import { buildWhatsAppOrderUrl } from '../../utils/whatsapp';
import { ProductVisual } from './ProductVisual';
import { MistButton } from './MistButton';

interface StoreCartPageProps {
  items: StoreCartItem[];
  config: WebsiteConfig;
  onUpdateQty: (key: string, delta: number) => void;
  onRemoveItem: (key: string) => void;
  onNavigate: (path: string) => void;
}

export const StoreCartPage: React.FC<StoreCartPageProps> = ({
  items,
  config,
  onUpdateQty,
  onRemoveItem,
  onNavigate,
}) => {
  const subtotal = items.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
  const threshold = Number(config.freeShippingThresholdPkr) || 0;
  const shippingFee =
    subtotal === 0 || (threshold > 0 && subtotal >= threshold)
      ? 0
      : Number(config.shippingFeePkr) || 0;
  const remaining = threshold > 0 ? Math.max(0, threshold - subtotal) : 0;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-14 space-y-8">
      <div className="rounded-2xl bg-white dark:bg-[#19080e] border border-[#590d22]/10 dark:border-[#ffccd5]/12 px-6 sm:px-8 py-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-mono uppercase tracking-[0.18em] text-[#b08d57] font-semibold">
            Shopping Bag
          </p>
          <h1 className="font-serif text-3xl sm:text-5xl font-semibold mt-1 text-[#1c1114] dark:text-[#fff0f3]">
            Your Selection
          </h1>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('/shop')}
          className="min-h-[44px] px-4 rounded-xl bg-[#f9f1f3] dark:bg-[#2a0f18] text-xs font-semibold uppercase tracking-[0.14em] text-[#590d22] dark:text-[#ffccd5] cursor-pointer inline-flex items-center gap-2"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Continue Shopping</span>
        </button>
      </div>

      {items.length === 0 ? (
        <div className="rounded-2xl py-16 px-6 text-center space-y-5 bg-white dark:bg-[#19080e] border border-dashed border-[#590d22]/20">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#f9f1f3] dark:bg-[#2a0f18] flex items-center justify-center text-[#590d22] dark:text-[#ff8fa3]">
            <ShoppingBag className="w-6 h-6" />
          </div>
          <p className="font-serif text-3xl font-semibold">Your bag is currently empty.</p>
          <p className="text-base text-[#1c1114]/70 dark:text-[#ffccd5]/75 max-w-sm mx-auto">
            Explore our eight official perfumes in 18ML, 30ML, and 50ML bottles.
          </p>
          <MistButton
            variant="primary"
            onClick={() => onNavigate('/shop')}
            className="min-h-[48px] rounded-xl px-7 text-xs font-semibold uppercase tracking-[0.16em]"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Shop Perfumes</span>
          </MistButton>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7">
          <div className="lg:col-span-8 space-y-4">
            {threshold > 0 && (
              <div className="p-4 rounded-2xl bg-[#f9f1f3] dark:bg-[#220b12] border border-[#590d22]/10 space-y-2 text-sm">
                <p>
                  {remaining > 0 ? (
                    <>
                      Add <strong className="font-mono">Rs. {remaining.toLocaleString()}</strong> more for complimentary delivery.
                    </>
                  ) : (
                    <span className="font-semibold text-[#590d22] dark:text-[#ffb3c1]">
                      Complimentary delivery unlocked!
                    </span>
                  )}
                </p>
                <div className="h-2 rounded-full bg-[#590d22]/12 overflow-hidden">
                  <div
                    className="h-full bg-[#590d22] dark:bg-[#ff8fa3] transition-all"
                    style={{ width: `${Math.min(100, (subtotal / threshold) * 100)}%` }}
                  />
                </div>
              </div>
            )}

            {items.map((item) => (
              <div
                key={item.key}
                className="rounded-2xl p-4 sm:p-5 bg-white dark:bg-[#19080e] border border-[#590d22]/10 flex gap-4 sm:gap-5"
              >
                <button
                  type="button"
                  onClick={() => onNavigate(`/product/${item.product.slug}`)}
                  className="w-24 sm:w-28 h-28 sm:h-32 shrink-0 rounded-xl bg-[#f9f1f3] dark:bg-[#240d15] overflow-hidden cursor-pointer"
                >
                  <ProductVisual product={item.product} />
                </button>
                <div className="flex-1 flex flex-col justify-between min-w-0">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-mono uppercase tracking-wider text-[#b08d57]">
                        {item.product.badge || item.product.category}
                      </p>
                      <h3 className="font-serif text-xl sm:text-2xl font-semibold truncate">
                        {item.product.name}
                      </h3>
                      <p className="text-xs font-mono text-[#590d22] dark:text-[#ffccd5]">
                        {item.ml}ML · Rs. {item.unitPrice.toLocaleString()} each
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveItem(item.key)}
                      aria-label={`Remove ${item.product.name}`}
                      className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#590d22]/65 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between pt-3">
                    <div className="inline-flex items-center rounded-xl bg-[#f9f1f3] dark:bg-[#240d15] border border-[#590d22]/12 p-0.5">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.key, -1)}
                        aria-label="Decrease quantity"
                        className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg cursor-pointer"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="w-9 text-center text-sm font-mono font-semibold tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.key, 1)}
                        aria-label="Increase quantity"
                        className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                    <span className="text-base font-mono tabular-nums font-semibold">
                      Rs. {(item.unitPrice * item.quantity).toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <aside className="lg:col-span-4 h-fit rounded-2xl p-6 bg-white dark:bg-[#19080e] border border-[#590d22]/12 space-y-5">
            <h2 className="font-serif text-2xl font-semibold">Order Summary</h2>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-[#1c1114]/75 dark:text-[#ffccd5]/75">Subtotal</span>
                <span className="font-mono tabular-nums">Rs. {subtotal.toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#1c1114]/75 dark:text-[#ffccd5]/75">Delivery</span>
                <span className="font-mono tabular-nums">
                  {shippingFee === 0 ? 'Complimentary' : `Rs. ${shippingFee.toLocaleString()}`}
                </span>
              </div>
              <div className="flex justify-between pt-3 border-t border-[#590d22]/10 text-base font-semibold">
                <span>Total</span>
                <span className="font-mono tabular-nums">
                  Rs. {(subtotal + shippingFee).toLocaleString()}
                </span>
              </div>
            </div>

            <MistButton
              variant="primary"
              onClick={() => onNavigate('/checkout')}
              className="w-full min-h-[48px] rounded-xl text-xs font-semibold uppercase tracking-[0.16em]"
            >
              <span>Proceed to Checkout</span>
              <ArrowRight className="w-4 h-4" />
            </MistButton>
            <div className="flex items-center justify-center gap-1.5 text-xs text-[#590d22]/75 dark:text-[#ffccd5]/70">
              <ShieldCheck className="w-4 h-4" />
              <span>7-Day Verified Receipt Care</span>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};

interface StoreCheckoutViewProps {
  items: StoreCartItem[];
  config: WebsiteConfig;
  currentUser: AuthUser | null;
  onOrderComplete: (order: OnlineOrder) => void;
  onNavigate: (path: string) => void;
}

export const StoreCheckoutView: React.FC<StoreCheckoutViewProps> = ({
  items,
  config,
  currentUser,
  onOrderComplete,
  onNavigate,
}) => {
  const idempotencyKeyRef = useRef<string>(
    `web-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
  );

  const [form, setForm] = useState({
    customerName: currentUser?.fullName || currentUser?.name || '',
    customerPhone: '',
    customerEmail: currentUser?.email || '',
    shippingAddress: '',
    city: 'Lahore',
    postalCode: '',
    notes: '',
    isGift: false,
    giftMessage: '',
    paymentMethod: (config.codEnabled !== false ? 'COD' : 'BANK_TRANSFER') as
      | 'COD'
      | 'BANK_TRANSFER',
  });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [promoInput, setPromoInput] = useState('');
  const [appliedDiscount, setAppliedDiscount] = useState<DiscountValidationResult | null>(null);
  const [promoLoading, setPromoLoading] = useState(false);
  const [promoError, setPromoError] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<OnlineOrder | null>(null);
  const [copiedOrderNum, setCopiedOrderNum] = useState(false);

  const subtotal = items.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
  const discountAmount = appliedDiscount ? appliedDiscount.discountAmount : 0;
  const discountedSubtotal = Math.max(0, subtotal - discountAmount);
  const giftWrapFee = form.isGift ? Number(config.giftWrapFeePkr ?? 150) : 0;
  const threshold = Number(config.freeShippingThresholdPkr) || 0;
  const shippingFee =
    subtotal === 0 || (threshold > 0 && discountedSubtotal >= threshold)
      ? 0
      : Number(config.shippingFeePkr) || 0;
  const grandTotal = discountedSubtotal + giftWrapFee + shippingFee;

  const inputCls = (hasErr?: boolean) =>
    `w-full min-h-[44px] px-4 py-2.5 rounded-xl text-sm bg-[#fffbfa] dark:bg-[#12060a] border ${
      hasErr ? 'border-red-500' : 'border-[#590d22]/20 dark:border-[#ffccd5]/20'
    } text-[#1c1114] dark:text-[#fff0f3] placeholder:text-[#1c1114]/45 focus:border-[#590d22] focus:outline-none`;

  const handleApplyPromo = async () => {
    setPromoError(null);
    if (!promoInput.trim()) return;
    setPromoLoading(true);
    try {
      const res = await customerFeaturesApi.validateDiscount(promoInput.trim(), subtotal);
      setAppliedDiscount(res);
    } catch (err: any) {
      setAppliedDiscount(null);
      setPromoError(err?.message || 'Invalid promo code.');
    } finally {
      setPromoLoading(false);
    }
  };

  if (confirmedOrder) {
    const waHref = buildWhatsAppOrderUrl(
      config.contactPhone,
      `Assalam-o-Alaikum ZYROG! I just placed Order #${confirmedOrder.orderNumber} (${confirmedOrder.customerName}, Rs. ${Number(
        confirmedOrder.grandTotal
      ).toLocaleString()}).`
    );

    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-12 md:py-16 text-center space-y-6">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-emerald-100 dark:bg-emerald-950/50 flex items-center justify-center">
          <CheckCircle2 className="w-9 h-9 text-emerald-700 dark:text-emerald-400" />
        </div>
        <div className="space-y-2">
          <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#b08d57] font-semibold">
            Order Confirmed
          </p>
          <h1 className="font-serif text-4xl sm:text-5xl font-semibold">
            Thank You, {confirmedOrder.customerName}
          </h1>
          <p className="text-base text-[#1c1114]/75 dark:text-[#ffccd5]/80">
            Our boutique staff has received your order live and begun preparation.
          </p>
        </div>

        <div className="rounded-2xl p-6 bg-white dark:bg-[#19080e] border border-[#590d22]/12 text-left space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#590d22]/10">
            <div>
              <span className="text-xs font-mono uppercase tracking-wider text-[#590d22] dark:text-[#ff8fa3] block">
                Order Number
              </span>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="text-xl font-mono font-bold text-[#590d22] dark:text-[#ffb3c1]">
                  {confirmedOrder.orderNumber}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(confirmedOrder.orderNumber);
                    setCopiedOrderNum(true);
                    setTimeout(() => setCopiedOrderNum(false), 1800);
                  }}
                  aria-label="Copy order number"
                  className="min-h-[36px] px-2.5 rounded-lg bg-[#f9f1f3] dark:bg-[#2a0f18] text-xs font-mono inline-flex items-center gap-1 cursor-pointer"
                >
                  {copiedOrderNum ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedOrderNum ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>
            <div className="text-right">
              <span className="text-xs font-mono uppercase tracking-wider text-[#590d22] dark:text-[#ff8fa3] block">
                Total ({confirmedOrder.paymentMethod === 'COD' ? 'COD' : 'Bank Transfer'})
              </span>
              <span className="text-lg font-mono tabular-nums font-semibold">
                Rs. {Number(confirmedOrder.grandTotal).toLocaleString()}
              </span>
            </div>
          </div>

          <div className="space-y-2 text-sm">
            {confirmedOrder.items.map((it) => (
              <div key={it.id} className="rounded-xl px-3.5 py-2.5 bg-[#f9f1f3] dark:bg-[#220b12] flex justify-between">
                <span>
                  {it.fragranceName} ({it.mlSize}ML) × {it.quantity}
                </span>
                <span className="font-mono font-semibold tabular-nums">
                  Rs. {Number(it.subtotal).toLocaleString()}
                </span>
              </div>
            ))}
            {Number(confirmedOrder.discountAmount) > 0 && (
              <div className="flex justify-between px-2 text-emerald-700 dark:text-emerald-300 text-xs">
                <span>Discount ({confirmedOrder.discountCode})</span>
                <span className="font-mono">- Rs. {Number(confirmedOrder.discountAmount).toLocaleString()}</span>
              </div>
            )}
            {confirmedOrder.isGift && (
              <div className="flex justify-between px-2 text-xs">
                <span>Gift Wrap &amp; Note</span>
                <span className="font-mono">
                  {Number(confirmedOrder.giftWrapFee) > 0
                    ? `Rs. ${Number(confirmedOrder.giftWrapFee).toLocaleString()}`
                    : 'Included'}
                </span>
              </div>
            )}
          </div>

          {confirmedOrder.paymentMethod === 'BANK_TRANSFER' && config.bankTransferDetails && (
            <div className="rounded-xl p-4 bg-[#f9f1f3] dark:bg-[#240d15] text-sm">
              <p className="text-xs font-mono uppercase tracking-wider text-[#590d22] dark:text-[#ff8fa3] mb-1">
                Bank Transfer Instructions
              </p>
              <p className="whitespace-pre-line">{config.bankTransferDetails}</p>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <MistButton
            variant="primary"
            onClick={() =>
              onNavigate(
                `/track?order=${encodeURIComponent(confirmedOrder.orderNumber)}&phone=${encodeURIComponent(
                  confirmedOrder.customerPhone
                )}`
              )
            }
            className="min-h-[48px] rounded-xl px-6 text-xs font-semibold uppercase tracking-[0.16em]"
          >
            <span>Track Order</span>
            <ArrowRight className="w-4 h-4" />
          </MistButton>
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[48px] px-5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold uppercase tracking-[0.14em] inline-flex items-center gap-2"
          >
            <MessageCircle className="w-4 h-4" />
            <span>WhatsApp Order</span>
          </a>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16">
        <div className="rounded-2xl py-16 px-6 text-center space-y-4 bg-white dark:bg-[#19080e] border border-[#590d22]/12">
          <p className="font-serif text-3xl font-semibold">Your bag is empty.</p>
          <p className="text-sm text-[#1c1114]/70 dark:text-[#ffccd5]/75">
            Add a perfume before checking out.
          </p>
          <MistButton
            variant="primary"
            onClick={() => onNavigate('/shop')}
            className="min-h-[48px] rounded-xl px-7 text-xs font-semibold uppercase tracking-[0.16em]"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Shop Perfumes</span>
          </MistButton>
        </div>
      </div>
    );
  }

  const validateFields = () => {
    const errs: Record<string, string> = {};
    if (form.customerName.trim().length < 2) errs.customerName = 'Please enter your full name.';
    const digits = form.customerPhone.replace(/\D/g, '');
    if (digits.length < 10) errs.customerPhone = 'Enter a valid Pakistani mobile number (e.g. 0300 1234567).';
    if (form.customerEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.customerEmail.trim())) {
      errs.customerEmail = 'Enter a valid email or leave blank.';
    }
    if (form.shippingAddress.trim().length < 6) errs.shippingAddress = 'Enter your full house and street address.';
    if (form.city.trim().length < 2) errs.city = 'Enter your delivery city.';
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!validateFields()) return;

    setSubmitting(true);
    try {
      const order = await onlineOrdersApi.createOrder({
        idempotencyKey: idempotencyKeyRef.current,
        customerName: form.customerName.trim(),
        customerPhone: form.customerPhone.trim(),
        customerEmail: form.customerEmail.trim() || undefined,
        shippingAddress: form.shippingAddress.trim(),
        city: form.city.trim(),
        postalCode: form.postalCode.trim() || undefined,
        notes: form.notes.trim() || undefined,
        isGift: form.isGift,
        giftMessage: form.isGift ? form.giftMessage.trim() : undefined,
        discountCode: appliedDiscount?.code || undefined,
        paymentMethod: form.paymentMethod,
        items: items.map((it) => ({
          productId: it.product.id,
          mlSize: it.ml,
          quantity: it.quantity,
        })),
      });
      setConfirmedOrder(order);
      onOrderComplete(order);
    } catch (err: any) {
      setError(err?.message || 'Could not place your order. Please verify stock and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-14 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-mono uppercase tracking-[0.18em] text-[#b08d57] font-semibold">
            {currentUser ? `Signed in as ${currentUser.fullName}` : 'Guest Checkout · No Account Required'}
          </p>
          <h1 className="font-serif text-3xl sm:text-5xl font-semibold mt-1">Delivery Details</h1>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('/cart')}
          className="min-h-[44px] px-4 rounded-xl bg-[#f9f1f3] dark:bg-[#2a0f18] inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#590d22] dark:text-[#ffccd5] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Bag</span>
        </button>
      </div>

      {error && (
        <div role="alert" className="rounded-xl p-4 border border-red-400 bg-red-50 dark:bg-red-950/35 text-red-800 dark:text-red-200 text-sm flex items-start gap-2.5">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="grid grid-cols-1 lg:grid-cols-12 gap-7">
        <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#19080e] border border-[#590d22]/12 p-6 sm:p-8 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-mono uppercase tracking-wider text-[#590d22] dark:text-[#ffb3c1]">
                Full Name *
              </span>
              <input
                type="text"
                value={form.customerName}
                onChange={(e) => {
                  setForm({ ...form, customerName: e.target.value });
                  if (fieldErrors.customerName) setFieldErrors({ ...fieldErrors, customerName: '' });
                }}
                placeholder="Ali Khan"
                className={inputCls(Boolean(fieldErrors.customerName))}
              />
              {fieldErrors.customerName && <p className="text-xs text-red-600">{fieldErrors.customerName}</p>}
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-mono uppercase tracking-wider text-[#590d22] dark:text-[#ffb3c1]">
                Mobile Number *
              </span>
              <input
                type="tel"
                value={form.customerPhone}
                onChange={(e) => {
                  setForm({ ...form, customerPhone: e.target.value });
                  if (fieldErrors.customerPhone) setFieldErrors({ ...fieldErrors, customerPhone: '' });
                }}
                placeholder="0300 1234567"
                className={inputCls(Boolean(fieldErrors.customerPhone))}
              />
              {fieldErrors.customerPhone && <p className="text-xs text-red-600">{fieldErrors.customerPhone}</p>}
            </label>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-mono uppercase tracking-wider text-[#590d22] dark:text-[#ffb3c1]">
              Email (Optional)
            </span>
            <input
              type="email"
              value={form.customerEmail}
              onChange={(e) => {
                setForm({ ...form, customerEmail: e.target.value });
                if (fieldErrors.customerEmail) setFieldErrors({ ...fieldErrors, customerEmail: '' });
              }}
              placeholder="name@email.com"
              className={inputCls(Boolean(fieldErrors.customerEmail))}
            />
            {fieldErrors.customerEmail && <p className="text-xs text-red-600">{fieldErrors.customerEmail}</p>}
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-mono uppercase tracking-wider text-[#590d22] dark:text-[#ffb3c1]">
              Complete Street Address *
            </span>
            <textarea
              rows={2}
              value={form.shippingAddress}
              onChange={(e) => {
                setForm({ ...form, shippingAddress: e.target.value });
                if (fieldErrors.shippingAddress) setFieldErrors({ ...fieldErrors, shippingAddress: '' });
              }}
              placeholder="House / Flat, Street, Sector or Area"
              className={`${inputCls(Boolean(fieldErrors.shippingAddress))} resize-none`}
            />
            {fieldErrors.shippingAddress && <p className="text-xs text-red-600">{fieldErrors.shippingAddress}</p>}
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-mono uppercase tracking-wider text-[#590d22] dark:text-[#ffb3c1]">
                City *
              </span>
              <input
                type="text"
                value={form.city}
                onChange={(e) => {
                  setForm({ ...form, city: e.target.value });
                  if (fieldErrors.city) setFieldErrors({ ...fieldErrors, city: '' });
                }}
                className={inputCls(Boolean(fieldErrors.city))}
              />
              {fieldErrors.city && <p className="text-xs text-red-600">{fieldErrors.city}</p>}
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-mono uppercase tracking-wider text-[#590d22] dark:text-[#ffb3c1]">
                Delivery Notes (Optional)
              </span>
              <input
                type="text"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Call upon arrival"
                className={inputCls(false)}
              />
            </label>
          </div>

          {/* Gift Option */}
          <div className="rounded-xl p-4 bg-[#f9f1f3] dark:bg-[#240b14] border border-[#590d22]/12 space-y-3">
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <span className="flex items-center gap-2.5 text-sm font-medium">
                <Gift className="w-4 h-4 text-[#b08d57]" />
                <span>Add Gift Box &amp; Personal Card</span>
              </span>
              <span className="flex items-center gap-2 text-xs font-mono">
                <span>
                  {Number(config.giftWrapFeePkr ?? 150) > 0
                    ? `+ Rs. ${Number(config.giftWrapFeePkr ?? 150).toLocaleString()}`
                    : 'Free'}
                </span>
                <input
                  type="checkbox"
                  checked={form.isGift}
                  onChange={(e) => setForm({ ...form, isGift: e.target.checked })}
                  className="w-5 h-5 accent-[#590d22]"
                />
              </span>
            </label>
            {form.isGift && (
              <textarea
                rows={2}
                value={form.giftMessage}
                onChange={(e) => setForm({ ...form, giftMessage: e.target.value })}
                placeholder="Write a message to print inside the gift card..."
                className="w-full p-3 rounded-xl text-sm bg-white dark:bg-[#16070c] border border-[#590d22]/15 focus:outline-none"
              />
            )}
          </div>

          {/* Payment Method */}
          <div className="space-y-3 pt-1">
            <span className="text-xs font-mono uppercase tracking-wider text-[#590d22] dark:text-[#ffb3c1] block">
              Payment Method
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {config.codEnabled !== false && (
                <button
                  type="button"
                  onClick={() => setForm({ ...form, paymentMethod: 'COD' })}
                  className={`min-h-[68px] rounded-xl p-4 text-left border cursor-pointer ${
                    form.paymentMethod === 'COD'
                      ? 'border-[#590d22] bg-[#590d22] text-white'
                      : 'border-[#590d22]/20 bg-[#fffbfa] dark:bg-[#12060a]'
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider">
                    <Banknote className="w-4 h-4" />
                    <span>Cash on Delivery</span>
                  </div>
                  <p className="text-xs opacity-85 mt-1">Pay when your parcel arrives.</p>
                </button>
              )}
              {config.bankTransferEnabled !== false && (
                <button
                  type="button"
                  onClick={() => setForm({ ...form, paymentMethod: 'BANK_TRANSFER' })}
                  className={`min-h-[68px] rounded-xl p-4 text-left border cursor-pointer ${
                    form.paymentMethod === 'BANK_TRANSFER'
                      ? 'border-[#590d22] bg-[#590d22] text-white'
                      : 'border-[#590d22]/20 bg-[#fffbfa] dark:bg-[#12060a]'
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider">
                    <Building2 className="w-4 h-4" />
                    <span>Bank Transfer</span>
                  </div>
                  <p className="text-xs opacity-85 mt-1">Direct account transfer.</p>
                </button>
              )}
            </div>
            {form.paymentMethod === 'BANK_TRANSFER' && config.bankTransferDetails && (
              <div className="rounded-xl p-4 text-xs bg-[#f9f1f3] dark:bg-[#220b12] whitespace-pre-line">
                {config.bankTransferDetails}
              </div>
            )}
          </div>
        </div>

        {/* Summary Column + Discount Code */}
        <aside className="lg:col-span-5 h-fit rounded-2xl p-6 sm:p-8 bg-white dark:bg-[#19080e] border border-[#590d22]/12 space-y-5">
          <h2 className="font-serif text-2xl font-semibold">Order Summary</h2>
          <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
            {items.map((it) => (
              <div key={it.key} className="rounded-xl p-2.5 bg-[#f9f1f3] dark:bg-[#220b12] flex items-center justify-between gap-3 text-sm">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-12 h-14 shrink-0 rounded-lg overflow-hidden bg-white dark:bg-[#2a0f18]">
                    <ProductVisual product={it.product} />
                  </div>
                  <div className="min-w-0">
                    <p className="font-serif text-base font-semibold truncate">{it.product.name}</p>
                    <p className="text-xs font-mono text-[#590d22] dark:text-[#ffccd5]">
                      {it.ml}ML × {it.quantity}
                    </p>
                  </div>
                </div>
                <span className="font-mono tabular-nums font-semibold shrink-0">
                  Rs. {(it.unitPrice * it.quantity).toLocaleString()}
                </span>
              </div>
            ))}
          </div>

          {/* Discount Code Box */}
          <div className="pt-2 space-y-2">
            <label className="text-xs font-mono uppercase tracking-wider text-[#590d22] dark:text-[#ffb3c1] flex items-center gap-1.5">
              <Tag className="w-3.5 h-3.5 text-[#b08d57]" />
              <span>Promo Code</span>
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={promoInput}
                onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                placeholder="Enter code"
                className="flex-1 min-h-[44px] px-3.5 rounded-xl text-sm font-mono bg-[#fffbfa] dark:bg-[#12060a] border border-[#590d22]/20"
              />
              {appliedDiscount ? (
                <button
                  type="button"
                  onClick={() => {
                    setAppliedDiscount(null);
                    setPromoInput('');
                  }}
                  className="min-h-[44px] px-4 rounded-xl border border-red-400 text-red-600 text-xs font-semibold cursor-pointer"
                >
                  Remove
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleApplyPromo}
                  disabled={promoLoading}
                  className="min-h-[44px] px-4 rounded-xl bg-[#590d22] text-white text-xs font-semibold uppercase tracking-wider cursor-pointer disabled:opacity-50"
                >
                  {promoLoading ? '...' : 'Apply'}
                </button>
              )}
            </div>
            {promoError && <p className="text-xs text-red-600">{promoError}</p>}
            {appliedDiscount && (
              <p className="text-xs text-emerald-700 dark:text-emerald-300 font-medium">
                Code {appliedDiscount.code} applied: -Rs. {appliedDiscount.discountAmount.toLocaleString()}
              </p>
            )}
          </div>

          <div className="space-y-2.5 pt-3 border-t border-[#590d22]/10 text-sm">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span className="font-mono tabular-nums">Rs. {subtotal.toLocaleString()}</span>
            </div>
            {discountAmount > 0 && (
              <div className="flex justify-between text-emerald-700 dark:text-emerald-300">
                <span>Discount ({appliedDiscount?.code})</span>
                <span className="font-mono tabular-nums">- Rs. {discountAmount.toLocaleString()}</span>
              </div>
            )}
            {form.isGift && (
              <div className="flex justify-between">
                <span>Gift Wrap</span>
                <span className="font-mono tabular-nums">
                  {giftWrapFee === 0 ? 'Included' : `Rs. ${giftWrapFee.toLocaleString()}`}
                </span>
              </div>
            )}
            <div className="flex justify-between">
              <span>Delivery</span>
              <span className="font-mono tabular-nums">
                {shippingFee === 0 ? 'Complimentary' : `Rs. ${shippingFee.toLocaleString()}`}
              </span>
            </div>
            <div className="flex justify-between pt-3 border-t border-[#590d22]/10 text-lg font-semibold">
              <span>Total Due</span>
              <span className="font-mono tabular-nums">Rs. {grandTotal.toLocaleString()}</span>
            </div>
          </div>

          <MistButton
            type="submit"
            variant="primary"
            disabled={submitting}
            className="w-full min-h-[48px] rounded-xl text-xs font-semibold uppercase tracking-[0.16em]"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Placing Order...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>Place Order — Rs. {grandTotal.toLocaleString()}</span>
              </>
            )}
          </MistButton>
        </aside>
      </form>
    </div>
  );
};
