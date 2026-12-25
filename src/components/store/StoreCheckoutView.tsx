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
import {
  StoreCartItem,
  WebsiteConfig,
  OnlineOrder,
  DiscountValidationResult,
} from '../../types/storefront';
import { onlineOrdersApi } from '../../api/onlineOrders';
import { customerFeaturesApi } from '../../api/customerFeatures';
import { AuthUser } from '../../api/auth';
import { buildWhatsAppOrderUrl } from '../../utils/whatsapp';
import { ProductVisual } from './ProductVisual';
import { EasyPaisaQrCard } from '../EasyPaisaQrCard';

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
      <div className="rounded-2xl bg-[#F5FAF9] border border-[#062B2F]/12 px-6 sm:px-8 py-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-mono uppercase tracking-[0.18em] text-[#0E5960] font-semibold">
            Shopping Bag
          </p>
          <h1 className="font-serif text-3xl sm:text-5xl font-semibold mt-1 text-[#101819]">
            Your Selection
          </h1>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('/shop')}
          className="min-h-[44px] px-4 rounded-xl bg-white border border-[#062B2F]/15 text-xs font-semibold uppercase tracking-[0.14em] text-[#062B2F] hover:border-[#6C5CE7] cursor-pointer inline-flex items-center gap-2 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Continue Shopping</span>
        </button>
      </div>

      {items.length === 0 ? (
        <div className="rounded-2xl py-16 px-6 text-center space-y-5 bg-[#F5FAF9] border border-dashed border-[#062B2F]/25">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-white border border-[#062B2F]/12 flex items-center justify-center text-[#062B2F]">
            <ShoppingBag className="w-6 h-6" />
          </div>
          <p className="font-serif text-3xl font-semibold text-[#101819]">
            Your bag is currently empty.
          </p>
          <p className="text-base text-[#101819]/75 max-w-sm mx-auto">
            Explore our official perfumes in 18ML, 30ML, and 50ML bottles.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('/shop')}
            className="min-h-[48px] rounded-xl px-7 bg-[#F2A63B] hover:bg-[#f5b459] text-[#101819] text-xs font-semibold uppercase tracking-[0.16em] inline-flex items-center gap-2 cursor-pointer transition-colors"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Shop Perfumes</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7">
          <div className="lg:col-span-8 space-y-4">
            {threshold > 0 && (
              <div className="p-4 rounded-2xl bg-[#F5FAF9] border border-[#062B2F]/12 space-y-2 text-sm">
                <p>
                  {remaining > 0 ? (
                    <>
                      Add <strong className="font-mono">Rs. {remaining.toLocaleString()}</strong> more for complimentary delivery.
                    </>
                  ) : (
                    <span className="font-semibold text-[#062B2F]">
                      Complimentary delivery unlocked!
                    </span>
                  )}
                </p>
                <div className="h-2 rounded-full bg-[#DCE8E5] overflow-hidden">
                  <div
                    className="h-full bg-[#062B2F] transition-all"
                    style={{ width: `${Math.min(100, (subtotal / threshold) * 100)}%` }}
                  />
                </div>
              </div>
            )}

            {items.map((item) => (
              <div
                key={item.key}
                className="rounded-2xl p-4 sm:p-5 bg-white border border-[#062B2F]/12 flex gap-4 sm:gap-5"
              >
                <button
                  type="button"
                  onClick={() => onNavigate(`/product/${item.product.slug}`)}
                  className="w-24 sm:w-28 h-28 sm:h-32 shrink-0 rounded-xl bg-[#DCE8E5] overflow-hidden cursor-pointer"
                >
                  <ProductVisual product={item.product} />
                </button>
                <div className="flex-1 flex flex-col justify-between min-w-0">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-mono uppercase tracking-wider text-[#0E5960]">
                        {item.product.badge || item.product.category}
                      </p>
                      <h3 className="font-serif text-xl sm:text-2xl font-semibold truncate text-[#101819]">
                        {item.product.name}
                      </h3>
                      <p className="text-xs font-mono text-[#0E5960]">
                        {item.ml}ML · Rs. {item.unitPrice.toLocaleString()} each
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveItem(item.key)}
                      aria-label={`Remove ${item.product.name}`}
                      className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#101819]/60 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between pt-3">
                    <div className="inline-flex items-center rounded-xl bg-[#E8F1EF] border border-[#062B2F]/12 p-0.5">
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
                    <span className="text-base font-mono tabular-nums font-bold text-[#101819]">
                      Rs. {(item.unitPrice * item.quantity).toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <aside className="lg:col-span-4 h-fit rounded-2xl p-6 bg-white border border-[#062B2F]/14 space-y-5">
            <h2 className="font-serif text-2xl font-semibold text-[#101819]">Order Summary</h2>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-[#101819]/75">Subtotal</span>
                <span className="font-mono tabular-nums">Rs. {subtotal.toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#101819]/75">Delivery</span>
                <span className="font-mono tabular-nums">
                  {shippingFee === 0 ? 'Complimentary' : `Rs. ${shippingFee.toLocaleString()}`}
                </span>
              </div>
              <div className="flex justify-between pt-3 border-t border-[#062B2F]/12 text-base font-bold text-[#101819]">
                <span>Total</span>
                <span className="font-mono tabular-nums">
                  Rs. {(subtotal + shippingFee).toLocaleString()}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('/checkout')}
              className="w-full min-h-[48px] rounded-xl bg-[#F2A63B] hover:bg-[#f5b459] text-[#101819] text-xs font-semibold uppercase tracking-[0.14em] inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <span>Proceed to Checkout</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <div className="flex items-center justify-center gap-1.5 text-xs text-[#0E5960]">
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
    transactionId: '',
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
    `w-full min-h-[44px] px-4 py-2.5 rounded-xl text-sm bg-white border ${
      hasErr ? 'border-red-500' : 'border-[#062B2F]/18'
    } text-[#101819] placeholder:text-[#101819]/45 focus:border-[#6C5CE7] focus:outline-none`;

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
        <div className="w-16 h-16 mx-auto rounded-2xl bg-emerald-100 flex items-center justify-center">
          <CheckCircle2 className="w-9 h-9 text-emerald-700" />
        </div>
        <div className="space-y-2">
          <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#0E5960] font-semibold">
            Order Confirmed
          </p>
          <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-[#101819]">
            Thank You, {confirmedOrder.customerName}
          </h1>
          <p className="text-base text-[#101819]/75">
            Our boutique staff has received your order live and begun preparation.
          </p>
        </div>

        <div className="rounded-2xl p-6 bg-white border border-[#062B2F]/14 text-left space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#062B2F]/12">
            <div>
              <span className="text-xs font-mono uppercase tracking-wider text-[#0E5960] block">
                Order Number
              </span>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="text-xl font-mono font-bold text-[#062B2F]">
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
                  className="min-h-[36px] px-2.5 rounded-lg bg-[#E8F1EF] text-xs font-mono inline-flex items-center gap-1 cursor-pointer"
                >
                  {copiedOrderNum ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedOrderNum ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>
            <div className="text-right">
              <span className="text-xs font-mono uppercase tracking-wider text-[#0E5960] block">
                Total ({confirmedOrder.paymentMethod === 'COD' ? 'COD' : 'Bank Transfer'})
              </span>
              <span className="text-lg font-mono tabular-nums font-bold text-[#101819]">
                Rs. {Number(confirmedOrder.grandTotal).toLocaleString()}
              </span>
            </div>
          </div>

          <div className="space-y-2 text-sm">
            {confirmedOrder.items.map((it) => (
              <div
                key={it.id}
                className="rounded-xl px-3.5 py-2.5 bg-[#E8F1EF] flex justify-between"
              >
                <span>
                  {it.fragranceName} ({it.mlSize}ML) × {it.quantity}
                </span>
                <span className="font-mono font-semibold tabular-nums">
                  Rs. {Number(it.subtotal).toLocaleString()}
                </span>
              </div>
            ))}
            {Number(confirmedOrder.discountAmount) > 0 && (
              <div className="flex justify-between px-2 text-emerald-700 text-xs">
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

          {confirmedOrder.paymentMethod === 'BANK_TRANSFER' && (
            <div className="space-y-3">
              {confirmedOrder.transactionId && (
                <div className="rounded-xl p-4 bg-amber-50 border-2 border-[#F2A63B] flex flex-wrap items-center justify-between gap-2 text-left">
                  <div>
                    <span className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#062B2F] font-bold block">
                      Transaction ID Proof Submitted
                    </span>
                    <span className="text-lg font-mono font-bold text-[#101819] tracking-wider break-all">
                      {confirmedOrder.transactionId}
                    </span>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-[#062B2F] text-[#F2A63B] text-[11px] font-mono font-semibold">
                    Saved for Verification
                  </span>
                </div>
              )}
              <EasyPaisaQrCard variant="store" />
              {config.bankTransferDetails && (
                <div className="rounded-xl p-4 bg-[#E8F1EF] text-sm">
                  <p className="text-xs font-mono uppercase tracking-wider text-[#062B2F] font-semibold mb-1">
                    Bank Transfer Instructions
                  </p>
                  <p className="whitespace-pre-line">{config.bankTransferDetails}</p>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() =>
              onNavigate(
                `/track?order=${encodeURIComponent(confirmedOrder.orderNumber)}&phone=${encodeURIComponent(
                  confirmedOrder.customerPhone
                )}`
              )
            }
            className="min-h-[48px] rounded-xl px-6 bg-[#F2A63B] hover:bg-[#f5b459] text-[#101819] text-xs font-semibold uppercase tracking-[0.14em] inline-flex items-center gap-2 cursor-pointer transition-colors"
          >
            <span>Track Order</span>
            <ArrowRight className="w-4 h-4" />
          </button>
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[48px] px-5 rounded-xl bg-[#062B2F] hover:bg-[#0E5960] text-[#E8F1EF] text-xs font-semibold uppercase tracking-[0.14em] inline-flex items-center gap-2 transition-colors"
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
        <div className="rounded-2xl py-16 px-6 text-center space-y-4 bg-white border border-[#062B2F]/12">
          <p className="font-serif text-3xl font-semibold text-[#101819]">Your bag is empty.</p>
          <p className="text-base text-[#101819]/75">Add a perfume before checking out.</p>
          <button
            type="button"
            onClick={() => onNavigate('/shop')}
            className="min-h-[48px] rounded-xl px-7 bg-[#F2A63B] hover:bg-[#f5b459] text-[#101819] text-xs font-semibold uppercase tracking-[0.14em] inline-flex items-center gap-2 cursor-pointer transition-colors"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Shop Perfumes</span>
          </button>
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
    if (form.paymentMethod === 'BANK_TRANSFER' && form.transactionId.trim().length < 4) {
      errs.transactionId = 'Please enter your Easypaisa / Bank Transaction ID (TID) proof.';
    }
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
        transactionId: form.paymentMethod === 'BANK_TRANSFER' ? form.transactionId.trim() : undefined,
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
          <p className="text-xs font-mono uppercase tracking-[0.18em] text-[#0E5960] font-semibold">
            {currentUser ? `Signed in as ${currentUser.fullName}` : 'Guest Checkout · No Account Required'}
          </p>
          <h1 className="font-serif text-3xl sm:text-5xl font-semibold mt-1 text-[#101819]">
            Delivery Details
          </h1>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('/cart')}
          className="min-h-[44px] px-4 rounded-xl bg-white border border-[#062B2F]/15 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#062B2F] hover:border-[#6C5CE7] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Bag</span>
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl p-4 border border-red-400 bg-red-50 text-red-800 text-sm flex items-start gap-2.5"
        >
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="grid grid-cols-1 lg:grid-cols-12 gap-7">
        <div className="lg:col-span-7 rounded-2xl bg-[#F5FAF9] border border-[#062B2F]/12 p-6 sm:p-8 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-mono uppercase tracking-wider text-[#062B2F] font-semibold">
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
              <span className="text-xs font-mono uppercase tracking-wider text-[#062B2F] font-semibold">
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
            <span className="text-xs font-mono uppercase tracking-wider text-[#062B2F] font-semibold">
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
            <span className="text-xs font-mono uppercase tracking-wider text-[#062B2F] font-semibold">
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
              <span className="text-xs font-mono uppercase tracking-wider text-[#062B2F] font-semibold">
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
              <span className="text-xs font-mono uppercase tracking-wider text-[#062B2F] font-semibold">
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
          <div className="rounded-xl p-4 bg-white border border-[#062B2F]/12 space-y-3">
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <span className="flex items-center gap-2.5 text-sm font-medium text-[#101819]">
                <Gift className="w-4 h-4 text-[#0E5960]" />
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
                  className="w-5 h-5 accent-[#062B2F]"
                />
              </span>
            </label>
            {form.isGift && (
              <textarea
                rows={2}
                value={form.giftMessage}
                onChange={(e) => setForm({ ...form, giftMessage: e.target.value })}
                placeholder="Write a message to print inside the gift card..."
                className="w-full p-3 rounded-xl text-sm bg-[#E8F1EF] border border-[#062B2F]/15 focus:outline-none focus:border-[#6C5CE7]"
              />
            )}
          </div>

          {/* Payment Method */}
          <div className="space-y-3 pt-1">
            <span className="text-xs font-mono uppercase tracking-wider text-[#062B2F] font-semibold block">
              Payment Method
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {config.codEnabled !== false && (
                <button
                  type="button"
                  onClick={() => setForm({ ...form, paymentMethod: 'COD' })}
                  className={`min-h-[68px] rounded-xl p-4 text-left border cursor-pointer transition-colors ${
                    form.paymentMethod === 'COD'
                      ? 'border-[#062B2F] bg-[#062B2F] text-[#E8F1EF]'
                      : 'border-[#062B2F]/18 bg-white text-[#101819]'
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider">
                    <Banknote className={`w-4 h-4 ${form.paymentMethod === 'COD' ? 'text-[#F2A63B]' : 'text-[#062B2F]'}`} />
                    <span>Cash on Delivery</span>
                  </div>
                  <p className="text-xs opacity-85 mt-1">Pay when your parcel arrives.</p>
                </button>
              )}
              {config.bankTransferEnabled !== false && (
                <button
                  type="button"
                  onClick={() => setForm({ ...form, paymentMethod: 'BANK_TRANSFER' })}
                  className={`min-h-[68px] rounded-xl p-4 text-left border cursor-pointer transition-colors ${
                    form.paymentMethod === 'BANK_TRANSFER'
                      ? 'border-[#062B2F] bg-[#062B2F] text-[#E8F1EF]'
                      : 'border-[#062B2F]/18 bg-white text-[#101819]'
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider">
                    <Building2 className={`w-4 h-4 ${form.paymentMethod === 'BANK_TRANSFER' ? 'text-[#F2A63B]' : 'text-[#062B2F]'}`} />
                    <span>QR / Bank Transfer</span>
                  </div>
                  <p className="text-xs opacity-85 mt-1">Easypaisa, Raast QR or bank transfer.</p>
                </button>
              )}
            </div>
            {form.paymentMethod === 'BANK_TRANSFER' && (
              <div className="space-y-3">
                <EasyPaisaQrCard variant="store" />
                <div className="rounded-2xl p-4 sm:p-5 bg-amber-50/90 border-2 border-[#F2A63B] space-y-2">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-mono uppercase tracking-[0.14em] text-[#062B2F] font-bold flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-[#062B2F]" />
                      <span>Enter: &quot;Transaction ID&quot; Proof *</span>
                    </span>
                    <input
                      type="text"
                      value={form.transactionId}
                      onChange={(e) => {
                        setForm({ ...form, transactionId: e.target.value });
                        if (fieldErrors.transactionId) {
                          setFieldErrors({ ...fieldErrors, transactionId: '' });
                        }
                      }}
                      placeholder="e.g. 2412345678901234 (Easypaisa TID / Ref #)"
                      maxLength={80}
                      className={`w-full min-h-[46px] px-4 py-2.5 rounded-xl text-sm font-mono font-semibold bg-white border ${
                        fieldErrors.transactionId ? 'border-red-500' : 'border-[#062B2F]/25'
                      } text-[#101819] placeholder:text-[#101819]/45 placeholder:font-sans placeholder:font-normal focus:border-[#062B2F] focus:outline-none`}
                    />
                  </label>
                  <p className="text-xs text-[#0E5960]">
                    Paste the Transaction ID (TID) from your Easypaisa, JazzCash, Raast, or bank transfer confirmation screen so our counter team can verify your payment instantly.
                  </p>
                  {fieldErrors.transactionId && (
                    <p className="text-xs font-semibold text-red-600">{fieldErrors.transactionId}</p>
                  )}
                </div>
                {config.bankTransferDetails && (
                  <div className="rounded-xl p-4 text-xs bg-white border border-[#062B2F]/12 whitespace-pre-line">
                    {config.bankTransferDetails}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Summary Column */}
        <aside className="lg:col-span-5 h-fit rounded-2xl p-6 sm:p-8 bg-white border border-[#062B2F]/14 space-y-5">
          <h2 className="font-serif text-2xl font-semibold text-[#101819]">Order Summary</h2>
          <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
            {items.map((it) => (
              <div
                key={it.key}
                className="rounded-xl p-2.5 bg-[#E8F1EF] flex items-center justify-between gap-3 text-sm"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-12 h-14 shrink-0 rounded-lg overflow-hidden bg-white">
                    <ProductVisual product={it.product} />
                  </div>
                  <div className="min-w-0">
                    <p className="font-serif text-base font-semibold truncate text-[#101819]">
                      {it.product.name}
                    </p>
                    <p className="text-xs font-mono text-[#0E5960]">
                      {it.ml}ML × {it.quantity}
                    </p>
                  </div>
                </div>
                <span className="font-mono tabular-nums font-bold shrink-0 text-[#101819]">
                  Rs. {(it.unitPrice * it.quantity).toLocaleString()}
                </span>
              </div>
            ))}
          </div>

          <div className="pt-2 space-y-2">
            <label className="text-xs font-mono uppercase tracking-wider text-[#062B2F] font-semibold flex items-center gap-1.5">
              <Tag className="w-3.5 h-3.5 text-[#0E5960]" />
              <span>Promo Code</span>
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={promoInput}
                onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                placeholder="Enter code"
                className="flex-1 min-h-[44px] px-3.5 rounded-xl text-sm font-mono bg-[#F5FAF9] border border-[#062B2F]/18"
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
                  className="min-h-[44px] px-4 rounded-xl bg-[#062B2F] text-[#E8F1EF] text-xs font-semibold uppercase tracking-wider cursor-pointer disabled:opacity-50"
                >
                  {promoLoading ? '...' : 'Apply'}
                </button>
              )}
            </div>
            {promoError && <p className="text-xs text-red-600">{promoError}</p>}
            {appliedDiscount && (
              <p className="text-xs text-emerald-700 font-medium">
                Code {appliedDiscount.code} applied: -Rs. {appliedDiscount.discountAmount.toLocaleString()}
              </p>
            )}
          </div>

          <div className="space-y-2.5 pt-3 border-t border-[#062B2F]/12 text-sm">
            <div className="flex justify-between">
              <span className="text-[#101819]/75">Subtotal</span>
              <span className="font-mono tabular-nums">Rs. {subtotal.toLocaleString()}</span>
            </div>
            {discountAmount > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>Discount ({appliedDiscount?.code})</span>
                <span className="font-mono tabular-nums">- Rs. {discountAmount.toLocaleString()}</span>
              </div>
            )}
            {form.isGift && (
              <div className="flex justify-between">
                <span className="text-[#101819]/75">Gift Wrap</span>
                <span className="font-mono tabular-nums">
                  {giftWrapFee === 0 ? 'Included' : `Rs. ${giftWrapFee.toLocaleString()}`}
                </span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-[#101819]/75">Delivery</span>
              <span className="font-mono tabular-nums">
                {shippingFee === 0 ? 'Complimentary' : `Rs. ${shippingFee.toLocaleString()}`}
              </span>
            </div>
            <div className="flex justify-between pt-3 border-t border-[#062B2F]/12 text-lg font-bold text-[#101819]">
              <span>Total Due</span>
              <span className="font-mono tabular-nums">Rs. {grandTotal.toLocaleString()}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[48px] rounded-xl bg-[#F2A63B] hover:bg-[#f5b459] text-[#101819] text-xs font-semibold uppercase tracking-[0.14em] inline-flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-50"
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
          </button>
        </aside>
      </form>
    </div>
  );
};
