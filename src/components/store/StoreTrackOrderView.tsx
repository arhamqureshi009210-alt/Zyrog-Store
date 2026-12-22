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
} from 'lucide-react';
import { onlineOrdersApi } from '../../api/onlineOrders';
import { AuthUser } from '../../api/auth';
import { OnlineOrderStatus, WebsiteConfig } from '../../types/storefront';
import { buildWhatsAppOrderUrl } from '../../utils/whatsapp';
import { MistButton } from './MistButton';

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

  const performLookup = useCallback(async (num: string, ph?: string) => {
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
  }, [currentUser?.role]);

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
        prev ? { ...prev, status: lastStatusEvent.status, updatedAt: lastStatusEvent.updatedAt } : prev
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
      <div className="rounded-2xl bg-white dark:bg-[#19080e] border border-[#590d22]/12 p-6 sm:p-8 space-y-6">
        <header className="space-y-2">
          <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#b08d57] font-semibold inline-flex items-center gap-1.5">
            <Truck className="w-4 h-4" />
            <span>Verified Order Tracking</span>
          </p>
          <h1 className="font-serif text-3xl sm:text-5xl font-semibold text-[#1c1114] dark:text-[#fff0f3]">
            Track Your Order
          </h1>
          <p className="text-base text-[#1c1114]/75 dark:text-[#ffccd5]/80 max-w-2xl">
            Enter your Order Number (e.g. WEB-000001) and full phone number (both 03XX and +92 3XX formats match).
          </p>
        </header>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <input
            type="text"
            value={orderNumber}
            onChange={(e) => setOrderNumber(e.target.value.toUpperCase())}
            placeholder="Order # (WEB-...)"
            required
            className="sm:col-span-5 min-h-[48px] px-4 rounded-xl text-sm font-mono bg-[#fffbfa] dark:bg-[#12060a] border border-[#590d22]/20 focus:border-[#590d22] focus:outline-none"
          />
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Phone (0300 1234567)"
            required={currentUser?.role !== 'ADMIN' && currentUser?.role !== 'STAFF'}
            className="sm:col-span-4 min-h-[48px] px-4 rounded-xl text-sm font-mono bg-[#fffbfa] dark:bg-[#12060a] border border-[#590d22]/20 focus:border-[#590d22] focus:outline-none"
          />
          <MistButton
            type="submit"
            variant="primary"
            disabled={loading}
            className="sm:col-span-3 min-h-[48px] rounded-xl px-5 text-xs font-semibold uppercase tracking-[0.16em]"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            <span>Track Order</span>
          </MistButton>
        </form>

        {error && (
          <div role="alert" className="rounded-xl p-4 border border-red-400 bg-red-50 dark:bg-red-950/35 text-sm text-red-800 dark:text-red-200 flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {tracked && (
        <div className="rounded-2xl bg-white dark:bg-[#19080e] border border-[#590d22]/12 overflow-hidden">
          <div className="bg-[#590d22] text-[#fff0f3] px-6 sm:px-8 py-6 flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-mono uppercase tracking-[0.18em] text-[#d9c39e]">
                Order Reference
              </p>
              <h2 className="text-2xl sm:text-3xl font-mono font-bold">{tracked.orderNumber}</h2>
              <p className="text-xs text-[#ffccd5] flex flex-wrap items-center gap-2">
                <span>{tracked.customerName}</span>
                <span>·</span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" />
                  {tracked.city}
                </span>
              </p>
            </div>
            <div className="sm:text-right space-y-2">
              <span className="inline-block px-3 py-1 rounded-lg bg-[#fff0f3] text-[#590d22] text-xs font-mono font-semibold uppercase">
                {tracked.status}
              </span>
              <p className="text-base font-mono tabular-nums font-semibold">
                Rs. {Number(tracked.grandTotal || 0).toLocaleString()}
              </p>
            </div>
          </div>

          <div className="p-6 sm:p-8 space-y-6">
            {tracked.status === 'Cancelled' ? (
              <div className="rounded-xl flex items-center gap-3 p-4 border border-red-400 bg-red-50 dark:bg-red-950/30 text-sm text-red-800 dark:text-red-200">
                <XCircle className="w-5 h-5 shrink-0" />
                <span>This order has been cancelled. Reach us on WhatsApp if you need help.</span>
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
                      className={`rounded-xl p-3.5 text-center space-y-2 border ${
                        isCurrent
                          ? 'bg-[#590d22] text-white border-[#590d22]'
                          : done
                          ? 'bg-[#f9f1f3] dark:bg-[#2a0f18] border-[#590d22]/30 text-[#590d22] dark:text-[#fff0f3]'
                          : 'bg-[#fffbfa] dark:bg-[#14070b] border-[#590d22]/10 opacity-50'
                      }`}
                    >
                      <Icon className="w-4 h-4 mx-auto" />
                      <div className="text-xs font-mono font-semibold">{step}</div>
                    </div>
                  );
                })}
              </div>
            )}

            {Array.isArray(tracked.items) && tracked.items.length > 0 && (
              <div className="space-y-2.5 pt-2 border-t border-[#590d22]/10">
                <p className="text-xs font-mono uppercase tracking-wider text-[#590d22] dark:text-[#ff8fa3]">
                  Items in Order
                </p>
                {tracked.items.map((it: any, idx: number) => (
                  <div
                    key={`${it.fragranceName}-${idx}`}
                    className="rounded-xl px-4 py-3 bg-[#f9f1f3] dark:bg-[#220b12] flex justify-between items-center text-sm"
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

            <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-[#1c1114]/70 dark:text-[#ffccd5]/75">
                Last updated: {new Date(tracked.updatedAt).toLocaleString()}
              </span>
              <a
                href={buildWhatsAppOrderUrl(
                  config?.contactPhone || '+923001234567',
                  `Assalam-o-Alaikum ZYROG! I am checking status for Order #${tracked.orderNumber}.`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-2"
              >
                <MessageCircle className="w-4 h-4" />
                <span>WhatsApp Support ({tracked.orderNumber})</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
