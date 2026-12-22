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
} from 'lucide-react';
import { StoreCartItem, WebsiteConfig, OnlineOrder } from '../../types/storefront';
import { onlineOrdersApi } from '../../api/onlineOrders';
import { AuthUser } from '../../api/auth';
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

  return (
    <div className="max-w-6xl mx-auto px-5 md:px-10 py-10 md:py-16 space-y-8">
      <div className="rounded-[2rem] bg-white dark:bg-[#19080e] border border-[#590d22]/8 dark:border-[#ffccd5]/10 px-7 sm:px-9 py-6 flex flex-wrap items-center justify-between gap-4 shadow-[0_12px_36px_-22px_rgba(89,13,34,0.2)]">
        <div>
          <p className="text-[10px] font-mono uppercase tracking-[0.24em] text-[#a4133c] dark:text-[#ff8fa3]">
            Shopping Bag
          </p>
          <h1 className="font-serif text-3xl sm:text-5xl font-medium mt-1 text-[#2b0b15] dark:text-[#fff0f3]">
            Your Selection
          </h1>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('/shop')}
          className="px-4 py-2 rounded-xl bg-[#fff0f3] dark:bg-[#2a0f18] text-[11px] font-medium uppercase tracking-[0.16em] text-[#590d22] dark:text-[#ffccd5] hover:bg-[#ffccd5]/55 dark:hover:bg-[#3a1421] transition-colors cursor-pointer inline-flex items-center gap-1.5"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Continue Shopping</span>
        </button>
      </div>

      {items.length === 0 ? (
        <div className="rounded-[2rem] py-20 px-6 text-center space-y-5 bg-white dark:bg-[#19080e] border border-dashed border-[#590d22]/18 dark:border-[#ffccd5]/18">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#fff0f3] dark:bg-[#2a0f18] flex items-center justify-center text-[#a4133c] dark:text-[#ff8fa3]">
            <ShoppingBag className="w-6 h-6" />
          </div>
          <p className="font-serif text-3xl text-[#2b0b15] dark:text-[#fff0f3]">
            Your bag is currently empty.
          </p>
          <p className="text-sm text-[#590d22]/70 dark:text-[#ffccd5]/70 max-w-sm mx-auto">
            Explore our eight official extraits in 18ML, 30ML, and 50ML flacons.
          </p>
          <MistButton
            variant="primary"
            onClick={() => onNavigate('/shop')}
            className="rounded-xl px-7 py-3.5 text-[11px] font-semibold uppercase tracking-[0.18em]"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>Explore Collection</span>
          </MistButton>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7">
          <div className="lg:col-span-8 space-y-4">
            {items.map((item) => (
              <div
                key={item.key}
                className="rounded-3xl p-4 sm:p-5 bg-white dark:bg-[#19080e] border border-[#590d22]/8 dark:border-[#ffccd5]/10 shadow-[0_8px_28px_-18px_rgba(89,13,34,0.18)] flex gap-4 sm:gap-5"
              >
                <button
                  type="button"
                  onClick={() => onNavigate(`/product/${item.product.slug}`)}
                  className="w-24 sm:w-28 h-28 sm:h-32 shrink-0 rounded-2xl bg-[#fff0f3] dark:bg-[#240d15] overflow-hidden cursor-pointer"
                >
                  <ProductVisual product={item.product} />
                </button>
                <div className="flex-1 flex flex-col justify-between min-w-0">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#a4133c] dark:text-[#ff8fa3]">
                        {item.product.badge || item.product.category}
                      </p>
                      <h3 className="font-serif text-xl sm:text-2xl truncate text-[#2b0b15] dark:text-[#fff0f3]">
                        {item.product.name}
                      </h3>
                      <p className="text-xs font-mono text-[#800f2f]/80 dark:text-[#ffccd5]/75">
                        {item.ml}ML · Rs. {item.unitPrice.toLocaleString()} each
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveItem(item.key)}
                      aria-label={`Remove ${item.product.name}`}
                      className="p-2 rounded-xl text-[#800f2f]/60 hover:text-red-600 hover:bg-red-50 dark:text-[#ffccd5]/60 dark:hover:text-red-400 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between pt-3">
                    <div className="inline-flex items-center rounded-xl bg-[#fff5f7] dark:bg-[#240d15] border border-[#590d22]/12 dark:border-[#ffccd5]/12 p-0.5">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.key, -1)}
                        aria-label="Decrease quantity"
                        className="p-2 rounded-lg hover:bg-white dark:hover:bg-[#33111c] cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-9 text-center text-xs font-mono font-semibold tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.key, 1)}
                        aria-label="Increase quantity"
                        className="p-2 rounded-lg hover:bg-white dark:hover:bg-[#33111c] cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <span className="text-base font-mono tabular-nums font-semibold text-[#590d22] dark:text-[#fff0f3]">
                      Rs. {(item.unitPrice * item.quantity).toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <aside className="lg:col-span-4 h-fit rounded-3xl p-6 sm:p-7 bg-white dark:bg-[#19080e] border border-[#590d22]/10 dark:border-[#ffccd5]/12 shadow-[0_14px_40px_-24px_rgba(89,13,34,0.24)] space-y-5">
            <h2 className="font-serif text-2xl text-[#2b0b15] dark:text-[#fff0f3]">
              Order Summary
            </h2>
            <div className="space-y-3 text-xs sm:text-sm">
              <div className="flex justify-between">
                <span className="text-[#590d22]/75 dark:text-[#ffccd5]/75">Subtotal</span>
                <span className="font-mono tabular-nums">Rs. {subtotal.toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#590d22]/75 dark:text-[#ffccd5]/75">Delivery</span>
                <span className="font-mono tabular-nums">
                  {shippingFee === 0 ? 'Complimentary' : `Rs. ${shippingFee.toLocaleString()}`}
                </span>
              </div>
              <div className="flex justify-between pt-3 border-t border-[#590d22]/10 dark:border-[#ffccd5]/10 text-base font-semibold text-[#2b0b15] dark:text-[#fff0f3]">
                <span>Total</span>
                <span className="font-mono tabular-nums">
                  Rs. {(subtotal + shippingFee).toLocaleString()}
                </span>
              </div>
            </div>

            <MistButton
              variant="primary"
              onClick={() => onNavigate('/checkout')}
              className="w-full rounded-xl py-3.5 text-[11px] font-semibold uppercase tracking-[0.2em]"
            >
              <span>Proceed to Checkout</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </MistButton>
            <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#800f2f]/75 dark:text-[#ffccd5]/65">
              <ShieldCheck className="w-3.5 h-3.5" />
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
    paymentMethod: (config.codEnabled !== false ? 'COD' : 'BANK_TRANSFER') as
      | 'COD'
      | 'BANK_TRANSFER',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<OnlineOrder | null>(null);

  const subtotal = items.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
  const threshold = Number(config.freeShippingThresholdPkr) || 0;
  const shippingFee =
    subtotal === 0 || (threshold > 0 && subtotal >= threshold)
      ? 0
      : Number(config.shippingFeePkr) || 0;
  const grandTotal = subtotal + shippingFee;

  const inputCls =
    'w-full px-4 py-3 rounded-xl text-sm bg-[#fff7f8] dark:bg-[#12060a] border border-[#590d22]/15 dark:border-[#ffccd5]/15 text-[#2b0b15] dark:text-[#fff0f3] placeholder:text-[#800f2f]/40 dark:placeholder:text-[#ffccd5]/35 focus:border-[#a4133c] dark:focus:border-[#ff8fa3] focus:outline-none';

  if (confirmedOrder) {
    return (
      <div className="max-w-2xl mx-auto px-5 md:px-10 py-14 md:py-20 text-center space-y-6">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-emerald-100 dark:bg-emerald-950/50 flex items-center justify-center">
          <CheckCircle2 className="w-9 h-9 text-emerald-700 dark:text-emerald-400 stroke-[1.7]" />
        </div>
        <div className="space-y-2">
          <p className="text-[10px] font-mono uppercase tracking-[0.26em] text-[#a4133c] dark:text-[#ff8fa3]">
            Order Received
          </p>
          <h1 className="font-serif text-4xl sm:text-5xl font-medium text-[#2b0b15] dark:text-[#fff0f3]">
            Thank You, {confirmedOrder.customerName}
          </h1>
          <p className="text-sm text-[#590d22]/75 dark:text-[#ffccd5]/78">
            Our boutique staff has received your order live and started preparing your fragrances.
          </p>
        </div>

        <div className="rounded-3xl p-6 sm:p-8 bg-white dark:bg-[#19080e] border border-[#590d22]/10 dark:border-[#ffccd5]/12 shadow-[0_14px_40px_-24px_rgba(89,13,34,0.22)] text-left space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#590d22]/10 dark:border-[#ffccd5]/10">
            <div>
              <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#800f2f] dark:text-[#ff8fa3] block">
                Tracking Number
              </span>
              <span className="text-xl font-mono font-bold tracking-wider text-[#a4133c] dark:text-[#ffb3c1]">
                {confirmedOrder.orderNumber}
              </span>
            </div>
            <div className="text-right">
              <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#800f2f] dark:text-[#ff8fa3] block">
                Total ({confirmedOrder.paymentMethod === 'COD' ? 'Cash on Delivery' : 'Bank Transfer'})
              </span>
              <span className="text-lg font-mono tabular-nums font-semibold text-[#2b0b15] dark:text-[#fff0f3]">
                Rs. {Number(confirmedOrder.grandTotal).toLocaleString()}
              </span>
            </div>
          </div>

          <div className="space-y-2 text-xs sm:text-sm">
            {confirmedOrder.items.map((it) => (
              <div
                key={it.id}
                className="rounded-xl px-3.5 py-2.5 bg-[#fff7f8] dark:bg-[#220b12] flex justify-between"
              >
                <span>
                  {it.fragranceName} ({it.mlSize}ML) × {it.quantity}
                </span>
                <span className="font-mono font-semibold tabular-nums">
                  Rs. {Number(it.subtotal).toLocaleString()}
                </span>
              </div>
            ))}
          </div>

          {confirmedOrder.paymentMethod === 'BANK_TRANSFER' && config.bankTransferDetails && (
            <div className="rounded-2xl p-4 bg-[#fff5f7] dark:bg-[#240d15] border border-[#590d22]/10 dark:border-[#ffccd5]/10 text-xs">
              <p className="font-mono text-[10px] uppercase tracking-wider text-[#a4133c] dark:text-[#ff8fa3] mb-1">
                Bank Transfer Instructions
              </p>
              <p className="whitespace-pre-line">{config.bankTransferDetails}</p>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <MistButton
            variant="primary"
            onClick={() => onNavigate(`/track?order=${encodeURIComponent(confirmedOrder.orderNumber)}`)}
            className="rounded-xl px-7 py-3.5 text-[11px] font-semibold uppercase tracking-[0.2em]"
          >
            <span>Track Live Status</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </MistButton>
          <MistButton
            variant="secondary"
            onClick={() => onNavigate('/shop')}
            className="rounded-xl px-6 py-3.5 text-[11px] font-semibold uppercase tracking-[0.18em]"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>Continue Shopping</span>
          </MistButton>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="max-w-2xl mx-auto px-5 md:px-10 py-16">
        <div className="rounded-[2rem] py-16 px-6 text-center space-y-4 bg-white dark:bg-[#19080e] border border-[#590d22]/10 dark:border-[#ffccd5]/10">
          <p className="font-serif text-3xl text-[#2b0b15] dark:text-[#fff0f3]">Your bag is empty.</p>
          <p className="text-xs text-[#800f2f]/80 dark:text-[#ffccd5]/70">
            Add a perfume from the collection before checking out.
          </p>
          <MistButton
            variant="primary"
            onClick={() => onNavigate('/shop')}
            className="rounded-xl px-7 py-3.5 text-[11px] font-semibold uppercase tracking-[0.2em]"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>Shop Collection</span>
          </MistButton>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!form.customerName.trim() || !form.customerPhone.trim() || !form.shippingAddress.trim()) {
      setError('Please complete your name, phone number, and full delivery address.');
      return;
    }

    setSubmitting(true);
    try {
      const order = await onlineOrdersApi.createOrder({
        idempotencyKey: idempotencyKeyRef.current,
        customerName: form.customerName.trim(),
        customerPhone: form.customerPhone.trim(),
        customerEmail: form.customerEmail.trim() || undefined,
        shippingAddress: form.shippingAddress.trim(),
        city: form.city.trim() || 'Lahore',
        postalCode: form.postalCode.trim() || undefined,
        notes: form.notes.trim() || undefined,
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
    <div className="max-w-6xl mx-auto px-5 md:px-10 py-10 md:py-16 space-y-7">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[10px] font-mono uppercase tracking-[0.26em] text-[#a4133c] dark:text-[#ff8fa3]">
            Direct Atelier Checkout
          </p>
          <h1 className="font-serif text-4xl sm:text-5xl font-medium mt-1 text-[#2b0b15] dark:text-[#fff0f3]">
            Delivery Details
          </h1>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('/cart')}
          className="px-4 py-2 rounded-xl bg-[#fff0f3] dark:bg-[#2a0f18] inline-flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.16em] text-[#590d22] dark:text-[#ffccd5] hover:bg-[#ffccd5]/55 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Bag</span>
        </button>
      </div>

      {error && (
        <div className="rounded-2xl p-4 border border-red-500/35 bg-red-50 dark:bg-red-950/35 text-red-800 dark:text-red-200 text-xs flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-7">
        <div className="lg:col-span-7 rounded-[2rem] bg-white dark:bg-[#19080e] border border-[#590d22]/8 dark:border-[#ffccd5]/10 shadow-[0_14px_40px_-24px_rgba(89,13,34,0.2)] p-6 sm:p-8 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#800f2f] dark:text-[#ffb3c1]">
                Full Name *
              </span>
              <input
                type="text"
                required
                value={form.customerName}
                onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                placeholder="Ali Khan"
                className={inputCls}
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#800f2f] dark:text-[#ffb3c1]">
                Phone Number *
              </span>
              <input
                type="tel"
                required
                value={form.customerPhone}
                onChange={(e) => setForm({ ...form, customerPhone: e.target.value })}
                placeholder="0300 1234567"
                className={inputCls}
              />
            </label>
          </div>

          <label className="block space-y-1.5">
            <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#800f2f] dark:text-[#ffb3c1]">
              Email Address (Optional — for receipt)
            </span>
            <input
              type="email"
              value={form.customerEmail}
              onChange={(e) => setForm({ ...form, customerEmail: e.target.value })}
              placeholder="name@email.com"
              className={inputCls}
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#800f2f] dark:text-[#ffb3c1]">
              Complete Delivery Address *
            </span>
            <textarea
              required
              rows={3}
              value={form.shippingAddress}
              onChange={(e) => setForm({ ...form, shippingAddress: e.target.value })}
              placeholder="House / Apartment, Street, Sector or Area"
              className={`${inputCls} resize-none`}
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#800f2f] dark:text-[#ffb3c1]">
                City *
              </span>
              <input
                type="text"
                required
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                placeholder="Lahore"
                className={inputCls}
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#800f2f] dark:text-[#ffb3c1]">
                Postal Code
              </span>
              <input
                type="text"
                value={form.postalCode}
                onChange={(e) => setForm({ ...form, postalCode: e.target.value })}
                placeholder="54000"
                className={inputCls}
              />
            </label>
          </div>

          <label className="block space-y-1.5">
            <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#800f2f] dark:text-[#ffb3c1]">
              Delivery / Gift Notes
            </span>
            <input
              type="text"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Optional note for our packaging team"
              className={inputCls}
            />
          </label>

          {/* Payment Method */}
          <div className="space-y-3 pt-2">
            <span className="text-[10px] font-mono uppercase tracking-[0.22em] text-[#800f2f] dark:text-[#ffb3c1] block">
              Payment Method
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {config.codEnabled !== false && (
                <button
                  type="button"
                  onClick={() => setForm({ ...form, paymentMethod: 'COD' })}
                  className={`rounded-2xl p-4 text-left border transition-all cursor-pointer ${
                    form.paymentMethod === 'COD'
                      ? 'border-[#590d22] bg-[#590d22] text-[#fff0f3] dark:border-[#ff8fa3]/40 dark:bg-[#a4133c]'
                      : 'border-[#590d22]/15 dark:border-[#ffccd5]/15 bg-[#fff7f8] dark:bg-[#12060a]'
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider">
                    <Banknote className="w-4 h-4" />
                    <span>Cash on Delivery</span>
                  </div>
                  <p className="text-[11px] opacity-80 mt-1">Pay when your parcel arrives.</p>
                </button>
              )}
              {config.bankTransferEnabled !== false && (
                <button
                  type="button"
                  onClick={() => setForm({ ...form, paymentMethod: 'BANK_TRANSFER' })}
                  className={`rounded-2xl p-4 text-left border transition-all cursor-pointer ${
                    form.paymentMethod === 'BANK_TRANSFER'
                      ? 'border-[#590d22] bg-[#590d22] text-[#fff0f3] dark:border-[#ff8fa3]/40 dark:bg-[#a4133c]'
                      : 'border-[#590d22]/15 dark:border-[#ffccd5]/15 bg-[#fff7f8] dark:bg-[#12060a]'
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider">
                    <Building2 className="w-4 h-4" />
                    <span>Bank Transfer</span>
                  </div>
                  <p className="text-[11px] opacity-80 mt-1">Direct account transfer.</p>
                </button>
              )}
            </div>
            {form.paymentMethod === 'BANK_TRANSFER' && config.bankTransferDetails && (
              <div className="rounded-2xl p-4 text-xs border border-[#590d22]/10 dark:border-[#ffccd5]/10 bg-[#fff5f7] dark:bg-[#220b12] whitespace-pre-line">
                {config.bankTransferDetails}
              </div>
            )}
          </div>
        </div>

        {/* Summary Column */}
        <aside className="lg:col-span-5 h-fit rounded-[2rem] p-6 sm:p-8 bg-white dark:bg-[#19080e] border border-[#590d22]/10 dark:border-[#ffccd5]/12 shadow-[0_14px_40px_-24px_rgba(89,13,34,0.24)] space-y-5">
          <h2 className="font-serif text-2xl sm:text-3xl text-[#2b0b15] dark:text-[#fff0f3]">
            Order Summary
          </h2>
          <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
            {items.map((it) => (
              <div
                key={it.key}
                className="rounded-2xl p-2.5 bg-[#fff7f8] dark:bg-[#220b12] flex items-center justify-between gap-3 text-xs"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-12 h-14 shrink-0 rounded-xl bg-[#fff0f3] dark:bg-[#2a0f18] overflow-hidden">
                    <ProductVisual product={it.product} />
                  </div>
                  <div className="min-w-0">
                    <p className="font-serif text-base truncate text-[#2b0b15] dark:text-[#fff0f3]">
                      {it.product.name}
                    </p>
                    <p className="text-[11px] font-mono text-[#800f2f]/80 dark:text-[#ffccd5]/70">
                      {it.ml}ML × {it.quantity}
                    </p>
                  </div>
                </div>
                <span className="font-mono tabular-nums font-semibold shrink-0 text-[#590d22] dark:text-[#fff0f3]">
                  Rs. {(it.unitPrice * it.quantity).toLocaleString()}
                </span>
              </div>
            ))}
          </div>

          <div className="space-y-2.5 pt-3 border-t border-[#590d22]/10 dark:border-[#ffccd5]/10 text-xs sm:text-sm">
            <div className="flex justify-between">
              <span className="text-[#590d22]/75 dark:text-[#ffccd5]/75">Subtotal</span>
              <span className="font-mono tabular-nums">Rs. {subtotal.toLocaleString()}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#590d22]/75 dark:text-[#ffccd5]/75">Delivery</span>
              <span className="font-mono tabular-nums">
                {shippingFee === 0 ? 'Complimentary' : `Rs. ${shippingFee.toLocaleString()}`}
              </span>
            </div>
            <div className="flex justify-between pt-3 border-t border-[#590d22]/10 dark:border-[#ffccd5]/10 text-base font-semibold text-[#2b0b15] dark:text-[#fff0f3]">
              <span>Total Due</span>
              <span className="font-mono tabular-nums">Rs. {grandTotal.toLocaleString()}</span>
            </div>
          </div>

          <MistButton
            type="submit"
            variant="primary"
            disabled={submitting}
            className="w-full rounded-xl py-4 text-[11px] font-semibold uppercase tracking-[0.2em]"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Confirming Order...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>Place Order — Rs. {grandTotal.toLocaleString()}</span>
              </>
            )}
          </MistButton>
          <p className="text-[11px] text-center text-[#800f2f]/70 dark:text-[#ffccd5]/65">
            Prices are verified live against the ZYROG database before confirmation.
          </p>
        </aside>
      </form>
    </div>
  );
};
