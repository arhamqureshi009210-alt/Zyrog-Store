import React, { useState, useEffect, useCallback } from 'react';
import {
  Search,
  CheckCircle2,
  Clock,
  Package,
  Truck,
  XCircle,
  Loader2,
  AlertCircle,
  MapPin,
  MessageCircle,
  Copy,
  Check,
  CreditCard,
} from 'lucide-react';
import { onlineOrdersApi } from '../../api/onlineOrders';
import { AuthUser } from '../../api/auth';
import { OnlineOrderStatus, WebsiteConfig } from '../../types/storefront';
import { buildWhatsAppOrderUrl } from '../../utils/whatsapp';
import { LineRevealHeading } from './StoreMotion';

interface StoreTrackOrderViewProps {
  initialOrderNumber?: string;
  initialPhone?: string;
  config?: WebsiteConfig;
  currentUser: AuthUser | null;
  lastStatusEvent?: { orderNumber: string; status: string; updatedAt: string } | null;
}

const TIMELINE_STEPS: OnlineOrderStatus[] = [
  'Pending',
  'Confirmed',
  'Preparing',
  'Ready',
  'Shipped',
  'Delivered',
];

export const StoreTrackOrderView: React.FC<StoreTrackOrderViewProps> = ({
  initialOrderNumber = '',
  initialPhone = '',
  config,
  currentUser,
  lastStatusEvent,
}) => {
  const [orderNumber, setOrderNumber] = useState(initialOrderNumber);
  const [phone, setPhone] = useState(initialPhone);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tracked, setTracked] = useState<any | null>(null);
  const [copiedTid, setCopiedTid] = useState(false);

  const performLookup = useCallback(
    async (num: string, ph?: string) => {
      const cleanNum = num.trim();
      const cleanPhone = (ph || '').trim();
      if (!cleanNum) return;
      if (!cleanPhone && currentUser?.role !== 'ADMIN' && currentUser?.role !== 'STAFF') {
        setError('Please enter both your order number and full phone number.');
        return;
      }

      setLoading(true);
      setError(null);
      try {
        const data = await onlineOrdersApi.trackOrder(cleanNum, cleanPhone || undefined);
        setTracked(data);
      } catch (err: any) {
        setTracked(null);
        setError(err?.message || 'Order not found.');
      } finally {
        setLoading(false);
      }
    },
    [currentUser?.role]
  );

  useEffect(() => {
    if (initialOrderNumber && initialPhone) {
      setOrderNumber(initialOrderNumber);
      setPhone(initialPhone);
      void performLookup(initialOrderNumber, initialPhone);
    }
  }, [initialOrderNumber, initialPhone, performLookup]);

  useEffect(() => {
    if (
      lastStatusEvent &&
      tracked &&
      tracked.orderNumber === lastStatusEvent.orderNumber &&
      tracked.status !== lastStatusEvent.status
    ) {
      setTracked((prev: any) =>
        prev
          ? { ...prev, status: lastStatusEvent.status, updatedAt: lastStatusEvent.updatedAt }
          : prev
      );
    }
  }, [lastStatusEvent, tracked]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void performLookup(orderNumber, phone);
  };

  const activeStepIdx = tracked
    ? TIMELINE_STEPS.indexOf(tracked.status as OnlineOrderStatus)
    : -1;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-14 space-y-8">
      <div className="rounded-3xl bg-white border border-[#062B2F]/12 p-6 sm:p-8 space-y-6">
        <header className="space-y-2">
          <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#0E5960] font-semibold inline-flex items-center gap-1.5">
            <Truck className="w-4 h-4 text-[#6C5CE7]" />
            <span>Verified Order Tracking</span>
          </p>
          <LineRevealHeading
            as="h1"
            lines={['Track Your Order']}
            className="text-3xl sm:text-5xl font-semibold text-[#101819]"
          />
          <p className="text-base text-[#101819]/75 max-w-2xl">
            Enter your Order Number (e.g. WEB-000001) and full phone number (both 03XX and +92 3XX formats match).
          </p>
        </header>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <input
            type="text"
            value={orderNumber}
            onChange={(e) => setOrderNumber(e.target.value.toUpperCase())}
            placeholder="Order # (WEB-...)"
            aria-label="Order Number"
            required
            className="sm:col-span-5 min-h-[48px] px-4 rounded-xl text-sm font-mono bg-[#F5FAF9] border border-[#062B2F]/18 text-[#101819] placeholder:text-[#101819]/45 focus:border-[#6C5CE7] focus:outline-none"
          />
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Phone (0300 1234567)"
            aria-label="Phone Number"
            required={currentUser?.role !== 'ADMIN' && currentUser?.role !== 'STAFF'}
            className="sm:col-span-4 min-h-[48px] px-4 rounded-xl text-sm font-mono bg-[#F5FAF9] border border-[#062B2F]/18 text-[#101819] placeholder:text-[#101819]/45 focus:border-[#6C5CE7] focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading}
            className="sm:col-span-3 min-h-[48px] rounded-xl px-5 bg-[#F2A63B] hover:bg-[#f5b459] text-[#101819] text-xs font-semibold uppercase tracking-[0.14em] inline-flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-50"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            <span>Track Order</span>
          </button>
        </form>

        {error && (
          <div
            role="alert"
            className="rounded-xl p-4 border border-red-400 bg-red-50 text-sm text-red-900 flex items-center gap-2.5"
          >
            <AlertCircle className="w-4 h-4 shrink-0 text-red-700" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {tracked && (
        <div className="rounded-3xl bg-white border border-[#062B2F]/12 overflow-hidden">
          <div className="bg-[#062B2F] text-[#E8F1EF] px-6 sm:px-8 py-6 flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-mono uppercase tracking-[0.18em] text-[#F2A63B]">
                Order Reference
              </p>
              <h2 className="text-2xl sm:text-3xl font-mono font-bold text-white">
                {tracked.orderNumber}
              </h2>
              <p className="text-xs text-[#E8F1EF]/85 flex flex-wrap items-center gap-2">
                <span>{tracked.customerName}</span>
                <span>·</span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-[#F2A63B]" />
                  {tracked.city}
                </span>
              </p>
            </div>
            <div className="sm:text-right space-y-2">
              <span className="inline-block px-3 py-1 rounded-lg bg-[#F2A63B] text-[#101819] text-xs font-mono font-semibold uppercase">
                {tracked.status}
              </span>
              <p className="text-base font-mono tabular-nums font-semibold text-white">
                Rs. {Number(tracked.grandTotal || 0).toLocaleString()}
              </p>
            </div>
          </div>

          <div className="p-6 sm:p-8 space-y-6">
            {tracked.status === 'Cancelled' ? (
              <div className="rounded-xl flex items-center gap-3 p-4 border border-red-400 bg-red-50 text-sm text-red-900">
                <XCircle className="w-5 h-5 shrink-0 text-red-700" />
                <span>
                  This order has been cancelled. Reach us on WhatsApp if you need help.
                </span>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5">
                {TIMELINE_STEPS.map((step, idx) => {
                  const done = idx <= activeStepIdx;
                  const isCurrent = idx === activeStepIdx;
                  const Icon =
                    step === 'Pending'
                      ? Clock
                      : step === 'Delivered'
                      ? CheckCircle2
                      : step === 'Shipped'
                      ? Truck
                      : Package;
                  return (
                    <div
                      key={step}
                      className={`rounded-xl p-3.5 text-center space-y-2 border transition-colors ${
                        isCurrent
                          ? 'bg-[#062B2F] text-[#E8F1EF] border-[#062B2F]'
                          : done
                          ? 'bg-[#F5FAF9] border-[#062B2F]/35 text-[#062B2F]'
                          : 'bg-white border-[#062B2F]/12 text-[#101819]/45'
                      }`}
                    >
                      <Icon
                        className={`w-4 h-4 mx-auto ${
                          isCurrent ? 'text-[#F2A63B]' : done ? 'text-[#6C5CE7]' : ''
                        }`}
                      />
                      <div className="text-xs font-mono font-semibold">{step}</div>
                    </div>
                  );
                })}
              </div>
            )}

            {Array.isArray(tracked.items) && tracked.items.length > 0 && (
              <div className="space-y-2.5 pt-2 border-t border-[#062B2F]/12">
                <p className="text-xs font-mono uppercase tracking-wider text-[#0E5960] font-semibold">
                  Items in Order
                </p>
                {tracked.items.map((it: any, idx: number) => (
                  <div
                    key={`${it.fragranceName}-${idx}`}
                    className="rounded-xl px-4 py-3 bg-[#F5FAF9] border border-[#062B2F]/10 flex justify-between items-center text-sm text-[#101819]"
                  >
                    <span className="font-medium">
                      {it.fragranceName} ({it.mlSize}ML) × {it.quantity}
                    </span>
                    <span className="font-mono font-semibold tabular-nums">
                      Rs. {Number(it.subtotal).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Payment Method & Submitted Transaction ID Proof */}
            {(tracked.paymentMethod || tracked.transactionId) && (
              <div className="rounded-2xl p-4 bg-[#F5FAF9] border border-[#062B2F]/14 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-white border border-[#062B2F]/12 flex items-center justify-center shrink-0">
                    <CreditCard className="w-4 h-4 text-[#0E5960]" />
                  </div>
                  <div className="space-y-0.5">
                    <p className="text-xs font-mono uppercase tracking-[0.14em] text-[#0E5960] font-semibold">
                      Payment Method
                    </p>
                    <p className="text-sm font-semibold text-[#101819]">
                      {tracked.paymentMethod === 'COD'
                        ? 'Cash on Delivery (COD)'
                        : 'Easypaisa / Raast QR / Bank Transfer'}
                    </p>
                    {tracked.transactionId && (
                      <p className="text-xs text-[#101819]/80 pt-0.5">
                        Transaction ID (TID):{' '}
                        <span className="font-mono font-bold text-[#062B2F] tracking-wide">
                          {tracked.transactionId}
                        </span>
                      </p>
                    )}
                  </div>
                </div>

                {tracked.transactionId && (
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(String(tracked.transactionId));
                      setCopiedTid(true);
                      window.setTimeout(() => setCopiedTid(false), 1800);
                    }}
                    className="min-h-[40px] px-3.5 rounded-xl bg-white hover:bg-[#062B2F] hover:text-[#E8F1EF] border border-[#062B2F]/20 text-[#062B2F] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    {copiedTid ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy TID</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            )}

            <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-[#101819]/70">
                Last updated: {new Date(tracked.updatedAt).toLocaleString()}
              </span>
              <a
                href={buildWhatsAppOrderUrl(
                  config?.contactPhone || '+923001234567',
                  `Assalam-o-Alaikum ZYROG! I am checking status for Order #${tracked.orderNumber}${
                    tracked.transactionId ? ` (TID: ${tracked.transactionId})` : ''
                  }.`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] px-4 rounded-xl bg-[#062B2F] hover:bg-[#0E5960] text-[#E8F1EF] text-xs font-semibold inline-flex items-center gap-2 transition-colors"
              >
                <MessageCircle className="w-4 h-4 text-[#F2A63B]" />
                <span>WhatsApp Support ({tracked.orderNumber})</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
