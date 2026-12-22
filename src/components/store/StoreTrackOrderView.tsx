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
} from 'lucide-react';
import { onlineOrdersApi } from '../../api/onlineOrders';
import { AuthUser } from '../../api/auth';
import { OnlineOrder, OnlineOrderStatus } from '../../types/storefront';
import { MistButton } from './MistButton';

interface StoreTrackOrderViewProps {
  initialOrderNumber?: string;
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
  currentUser,
  lastStatusEvent,
}) => {
  const [orderNumber, setOrderNumber] = useState(initialOrderNumber);
  const [phoneLast4, setPhoneLast4] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tracked, setTracked] = useState<any | null>(null);
  const [myOrders, setMyOrders] = useState<OnlineOrder[]>([]);
  const [loadingMyOrders, setLoadingMyOrders] = useState(false);

  const performLookup = useCallback(async (num: string, last4?: string) => {
    const clean = num.trim();
    if (!clean) return;
    setLoading(true);
    setError(null);
    try {
      const data = await onlineOrdersApi.trackOrder(clean, last4?.trim() || undefined);
      setTracked(data);
    } catch (err: any) {
      setTracked(null);
      setError(err?.message || 'No order found with that tracking number.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialOrderNumber) {
      setOrderNumber(initialOrderNumber);
      void performLookup(initialOrderNumber);
    }
  }, [initialOrderNumber, performLookup]);

  useEffect(() => {
    if (
      lastStatusEvent &&
      tracked &&
      tracked.orderNumber === lastStatusEvent.orderNumber &&
      tracked.status !== lastStatusEvent.status
    ) {
      setTracked((prev: any) =>
        prev
          ? {
              ...prev,
              status: lastStatusEvent.status,
              updatedAt: lastStatusEvent.updatedAt,
            }
          : prev
      );
    }
  }, [lastStatusEvent, tracked]);

  useEffect(() => {
    if (!currentUser) {
      setMyOrders([]);
      return;
    }
    setLoadingMyOrders(true);
    onlineOrdersApi
      .getMyOrders()
      .then((list) => setMyOrders(Array.isArray(list) ? list : []))
      .catch(() => setMyOrders([]))
      .finally(() => setLoadingMyOrders(false));
  }, [currentUser, lastStatusEvent]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void performLookup(orderNumber, phoneLast4);
  };

  const activeStepIdx = tracked
    ? TIMELINE_STEPS.indexOf(tracked.status as OnlineOrderStatus)
    : -1;

  return (
    <div className="max-w-5xl mx-auto px-5 md:px-10 py-10 md:py-16 space-y-8">
      {/* Sculptural Header + Search Card */}
      <div className="rounded-[2rem] bg-white dark:bg-[#19080e] border border-[#590d22]/8 dark:border-[#ffccd5]/10 shadow-[0_18px_50px_-28px_rgba(89,13,34,0.22)] p-7 sm:p-10 space-y-7">
        <header className="space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#fff0f3] dark:bg-[#2a0f18] text-[#a4133c] dark:text-[#ff8fa3] text-[10px] font-mono uppercase tracking-[0.22em]">
            <Truck className="w-3.5 h-3.5" />
            <span>Live Dispatch Updates</span>
          </div>
          <h1 className="font-serif text-4xl sm:text-5xl font-medium text-[#2b0b15] dark:text-[#fff0f3]">
            Track Your Order
          </h1>
          <p className="text-sm text-[#590d22]/75 dark:text-[#ffccd5]/78 max-w-xl leading-relaxed">
            Enter your ZYROG tracking number (e.g. WEB-100001). Optionally add the last 4 digits of your phone number to view full delivery details.
          </p>
        </header>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <input
            type="text"
            value={orderNumber}
            onChange={(e) => setOrderNumber(e.target.value.toUpperCase())}
            placeholder="Order Number (WEB-...)"
            required
            className="sm:col-span-6 px-4 py-3.5 rounded-xl text-sm font-mono bg-[#fff7f8] dark:bg-[#12060a] border border-[#590d22]/15 dark:border-[#ffccd5]/15 text-[#2b0b15] dark:text-[#fff0f3] placeholder:text-[#800f2f]/40 dark:placeholder:text-[#ffccd5]/35 focus:border-[#a4133c] dark:focus:border-[#ff8fa3] focus:outline-none"
          />
          <input
            type="text"
            maxLength={4}
            value={phoneLast4}
            onChange={(e) => setPhoneLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
            placeholder="Phone last 4 (optional)"
            className="sm:col-span-3 px-4 py-3.5 rounded-xl text-sm font-mono bg-[#fff7f8] dark:bg-[#12060a] border border-[#590d22]/15 dark:border-[#ffccd5]/15 text-[#2b0b15] dark:text-[#fff0f3] placeholder:text-[#800f2f]/40 dark:placeholder:text-[#ffccd5]/35 focus:border-[#a4133c] dark:focus:border-[#ff8fa3] focus:outline-none"
          />
          <MistButton
            type="submit"
            variant="primary"
            disabled={loading}
            className="sm:col-span-3 rounded-xl px-5 py-3.5 text-[11px] font-semibold uppercase tracking-[0.18em]"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            <span>Track</span>
          </MistButton>
        </form>

        {error && (
          <div className="rounded-2xl p-4 border border-red-500/30 bg-red-50 dark:bg-red-950/35 text-xs text-red-800 dark:text-red-200 flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* Live Status Dossier */}
      {tracked && (
        <div className="rounded-[2rem] bg-white dark:bg-[#19080e] border border-[#590d22]/10 dark:border-[#ffccd5]/12 shadow-[0_18px_50px_-28px_rgba(89,13,34,0.25)] overflow-hidden">
          <div className="bg-[#590d22] text-[#fff0f3] dark:bg-[#260912] px-6 sm:px-8 py-6 flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1">
              <p className="text-[10px] font-mono uppercase tracking-[0.22em] text-[#ffccd5]">
                Order Reference
              </p>
              <h2 className="text-2xl sm:text-3xl font-mono font-bold tracking-wide text-[#fff0f3]">
                {tracked.orderNumber}
              </h2>
              <p className="text-xs text-[#ffccd5]/85 flex flex-wrap items-center gap-2">
                <span>{tracked.customerName}</span>
                <span>·</span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3 h-3" />
                  {tracked.city}
                </span>
                {tracked.customerPhone ? (
                  <>
                    <span>·</span>
                    <span>{tracked.customerPhone}</span>
                  </>
                ) : null}
              </p>
              {tracked.shippingAddress && (
                <p className="text-xs text-[#ffccd5]/75 pt-0.5">{tracked.shippingAddress}</p>
              )}
            </div>
            <div className="sm:text-right space-y-1.5">
              <span
                className={`inline-block px-3 py-1 rounded-full text-[10px] font-mono font-semibold uppercase tracking-[0.18em] ${
                  tracked.status === 'Cancelled'
                    ? 'bg-red-200 text-red-900'
                    : tracked.status === 'Delivered'
                    ? 'bg-emerald-200 text-emerald-950'
                    : 'bg-[#fff0f3] text-[#590d22]'
                }`}
              >
                {tracked.status}
              </span>
              <p className="text-base font-mono tabular-nums font-semibold text-[#fff0f3]">
                Rs. {Number(tracked.grandTotal || 0).toLocaleString()}
              </p>
            </div>
          </div>

          <div className="p-6 sm:p-8 space-y-7">
            {tracked.status === 'Cancelled' ? (
              <div className="rounded-2xl flex items-center gap-3 p-4 border border-red-500/25 bg-red-50 dark:bg-red-950/30 text-sm text-red-800 dark:text-red-200">
                <XCircle className="w-5 h-5 shrink-0" />
                <span>This order has been cancelled. Contact our boutique if you need assistance.</span>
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
                      className={`rounded-2xl p-3.5 text-center space-y-2 transition-all border ${
                        isCurrent
                          ? 'bg-[#590d22] text-[#fff0f3] border-[#590d22] dark:bg-[#a4133c] dark:border-[#ff8fa3]/40 shadow-md'
                          : done
                          ? 'bg-[#fff0f3] dark:bg-[#2a0f18] border-[#a4133c]/25 dark:border-[#ff8fa3]/25 text-[#590d22] dark:text-[#fff0f3]'
                          : 'bg-[#fff7f8] dark:bg-[#14070b] border-[#590d22]/8 dark:border-[#ffccd5]/8 opacity-50'
                      }`}
                    >
                      <Icon
                        className={`w-4 h-4 mx-auto ${
                          isCurrent
                            ? 'text-[#ffccd5]'
                            : done
                            ? 'text-[#a4133c] dark:text-[#ff8fa3]'
                            : 'text-[#800f2f]/60 dark:text-[#ffccd5]/50'
                        }`}
                      />
                      <div className="text-[10px] font-mono uppercase tracking-wider font-semibold">
                        {step}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {Array.isArray(tracked.items) && tracked.items.length > 0 && (
              <div className="space-y-3 pt-2 border-t border-[#590d22]/10 dark:border-[#ffccd5]/10">
                <p className="text-[10px] font-mono uppercase tracking-[0.22em] text-[#800f2f] dark:text-[#ff8fa3]">
                  Items in Parcel
                </p>
                <div className="space-y-2">
                  {tracked.items.map((it: any) => (
                    <div
                      key={it.id}
                      className="rounded-xl px-4 py-3 bg-[#fff7f8] dark:bg-[#220b12] flex justify-between items-center text-xs sm:text-sm"
                    >
                      <span className="font-medium text-[#2b0b15] dark:text-[#fff0f3]">
                        {it.fragranceName} ({it.mlSize}ML) × {it.quantity}
                      </span>
                      <span className="font-mono font-semibold tabular-nums text-[#590d22] dark:text-[#ffccd5]">
                        Rs. {Number(it.subtotal).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Signed-in Customer Order History */}
      {currentUser && (
        <section className="rounded-[2rem] bg-white dark:bg-[#19080e] border border-[#590d22]/8 dark:border-[#ffccd5]/10 p-6 sm:p-8 space-y-4">
          <h2 className="font-serif text-3xl font-medium text-[#2b0b15] dark:text-[#fff0f3]">
            My Orders
          </h2>
          {loadingMyOrders ? (
            <p className="text-xs text-[#800f2f] dark:text-[#ffccd5]/70">
              Loading your order history...
            </p>
          ) : myOrders.length === 0 ? (
            <p className="text-xs text-[#800f2f]/80 dark:text-[#ffccd5]/70">
              No online orders linked to {currentUser.email} yet.
            </p>
          ) : (
            <div className="space-y-2.5">
              {myOrders.map((ord) => (
                <div
                  key={ord.id}
                  className="rounded-2xl p-4 bg-[#fff7f8] dark:bg-[#220b12] border border-[#590d22]/8 dark:border-[#ffccd5]/8 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <button
                      type="button"
                      onClick={() => {
                        setOrderNumber(ord.orderNumber);
                        setTracked(ord);
                      }}
                      className="inline-flex items-center gap-1.5 font-mono text-sm font-bold text-[#a4133c] dark:text-[#ffb3c1] hover:underline cursor-pointer"
                    >
                      <Package className="w-3.5 h-3.5" />
                      <span>{ord.orderNumber}</span>
                    </button>
                    <p className="text-xs text-[#590d22]/70 dark:text-[#ffccd5]/70 mt-0.5">
                      {new Date(ord.createdAt).toLocaleDateString()} · {ord.items.length} item(s)
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#590d22]/10 dark:bg-[#ffccd5]/12 text-[10px] font-mono font-semibold uppercase tracking-wider text-[#590d22] dark:text-[#ffccd5]">
                      {ord.status}
                    </span>
                    <span className="block text-xs font-mono tabular-nums font-medium text-[#590d22] dark:text-[#fff0f3] mt-1">
                      Rs. {Number(ord.grandTotal).toLocaleString()}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
