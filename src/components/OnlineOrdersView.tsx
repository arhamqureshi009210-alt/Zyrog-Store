import React, { useEffect, useMemo, useState } from 'react';
import {
  Globe,
  RefreshCw,
  Printer,
  CheckCircle2,
  XCircle,
  Clock,
  Truck,
  Package,
  MapPin,
  Phone,
  Mail,
  Search,
  RotateCcw,
  ShieldCheck,
  Copy,
  Check,
} from 'lucide-react';
import { OnlineOrder, OnlineOrderStatus } from '../types/storefront';
import { BusinessSettings } from '../types/pos';
import { salesApi, SaleClaimSummary } from '../api/sales';
import { toastService } from '../utils/toast';

interface OnlineOrdersViewProps {
  orders: OnlineOrder[];
  settings: BusinessSettings;
  isLiveConnected: boolean;
  onRefresh: () => void;
  onUpdateStatus: (orderId: string, status: OnlineOrderStatus) => Promise<void>;
  onPrintOrder: (order: OnlineOrder) => void;
}

const STATUS_TABS: Array<'All' | OnlineOrderStatus> = [
  'All',
  'Pending',
  'Confirmed',
  'Preparing',
  'Ready',
  'Shipped',
  'Delivered',
  'Cancelled',
];

const STATUS_STYLES: Record<OnlineOrderStatus, string> = {
  Pending: 'bg-[#800f2f]/25 border-[#ff8fa3]/40 text-[#ffccd5]',
  Confirmed: 'bg-[#590d22]/40 border-[#ffb3c1]/40 text-[#fff0f3]',
  Preparing: 'bg-[#381520] border-[#ff8fa3]/30 text-[#ffccd5]',
  Ready: 'bg-[#a4133c]/25 border-[#ff8fa3]/50 text-[#fff0f3]',
  Shipped: 'bg-sky-950/40 border-sky-400/35 text-sky-200',
  Delivered: 'bg-emerald-950/40 border-emerald-400/35 text-emerald-200',
  Cancelled: 'bg-red-950/40 border-red-400/40 text-red-200',
};

const CLAIM_STATUSES: SaleClaimSummary['status'][] = [
  'Open',
  'In Review',
  'Approved',
  'Resolved',
  'Rejected',
];

const NEXT_STATUS_ACTIONS: Partial<Record<OnlineOrderStatus, Array<{ label: string; next: OnlineOrderStatus; primary?: boolean }>>> = {
  Pending: [
    { label: 'Confirm', next: 'Confirmed', primary: true },
    { label: 'Cancel', next: 'Cancelled' },
  ],
  Confirmed: [
    { label: 'Prepare', next: 'Preparing', primary: true },
    { label: 'Cancel', next: 'Cancelled' },
  ],
  Preparing: [
    { label: 'Ready', next: 'Ready', primary: true },
    { label: 'Cancel', next: 'Cancelled' },
  ],
  Ready: [
    { label: 'Ship', next: 'Shipped', primary: true },
    { label: 'Cancel', next: 'Cancelled' },
  ],
  Shipped: [{ label: 'Delivered', next: 'Delivered', primary: true }],
};

export const OnlineOrdersView: React.FC<OnlineOrdersViewProps> = ({
  orders,
  settings,
  isLiveConnected,
  onRefresh,
  onUpdateStatus,
  onPrintOrder,
}) => {
  const [section, setSection] = useState<'orders' | 'claims'>('orders');
  const [statusFilter, setStatusFilter] = useState<'All' | OnlineOrderStatus>('All');
  const [search, setSearch] = useState('');
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [copiedTidId, setCopiedTidId] = useState<string | null>(null);

  const [claims, setClaims] = useState<SaleClaimSummary[]>([]);
  const [claimsLoading, setClaimsLoading] = useState(false);

  const loadClaims = async () => {
    setClaimsLoading(true);
    try {
      const list = await salesApi.listClaims();
      setClaims(Array.isArray(list) ? list : []);
    } catch {} finally {
      setClaimsLoading(false);
    }
  };

  useEffect(() => {
    void loadClaims();
  }, []);

  const counts = useMemo(() => {
    const map: Record<string, number> = { All: orders.length };
    for (const s of STATUS_TABS) if (s !== 'All') map[s] = 0;
    for (const o of orders) map[o.status] = (map[o.status] || 0) + 1;
    return map;
  }, [orders]);

  const openClaimsCount = useMemo(
    () => claims.filter((c) => c.status === 'Open' || c.status === 'In Review').length,
    [claims]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'All' && o.status !== statusFilter) return false;
      if (!q) return true;
      return (
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerPhone.toLowerCase().includes(q) ||
        o.city.toLowerCase().includes(q) ||
        String(o.transactionId || '').toLowerCase().includes(q)
      );
    });
  }, [orders, statusFilter, search]);

  const handleTransition = async (orderId: string, nextStatus: OnlineOrderStatus) => {
    setUpdatingId(orderId);
    try {
      await onUpdateStatus(orderId, nextStatus);
    } finally {
      setUpdatingId(null);
    }
  };

  const handleUpdateClaim = async (claimId: string, nextStatus: SaleClaimSummary['status']) => {
    setUpdatingId(claimId);
    try {
      const updated = await salesApi.updateClaimStatus(claimId, nextStatus);
      setClaims((prev) => prev.map((c) => (c.id === claimId ? updated : c)));
      toastService.success('Claim Updated', `Ticket marked as ${nextStatus}.`);
    } catch (err: any) {
      toastService.error('Update Failed', err?.message || 'Unable to update claim.');
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="flex-1 h-full overflow-y-auto custom-scroll bg-[#13060a] p-4 sm:p-6 space-y-5 select-text">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#ffccd5]/15 pb-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <Globe className="w-5 h-5 text-[#ff8fa3]" />
            <h2 className="font-serif text-2xl font-medium text-[#fff0f3] tracking-wide">
              Online Orders &amp; Returns
            </h2>
            <span className="text-[10px] font-mono uppercase px-2 py-0.5 bg-[#2b1019] border border-[#ff8fa3]/25 text-[#ffccd5]">
              {isLiveConnected ? 'Live Sync' : 'Reconnecting'}
            </span>
          </div>
          <p className="text-xs text-[#e0a8b4]">
            Manage website orders and 7-day customer return or complaint tickets from scanned QR receipts.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex border border-[#ffccd5]/15 bg-[#19080e] p-0.5">
            <button
              type="button"
              onClick={() => setSection('orders')}
              className={`px-3 py-1.5 text-xs font-medium cursor-pointer flex items-center gap-1.5 ${
                section === 'orders'
                  ? 'bg-[#a4133c] text-[#fff0f3]'
                  : 'text-[#e0a8b4] hover:text-white'
              }`}
            >
              <Package className="w-3 h-3" />
              <span>Orders ({orders.length})</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSection('claims');
                void loadClaims();
              }}
              className={`px-3 py-1.5 text-xs font-medium cursor-pointer flex items-center gap-1.5 ${
                section === 'claims'
                  ? 'bg-[#a4133c] text-[#fff0f3]'
                  : 'text-[#e0a8b4] hover:text-white'
              }`}
            >
              <RotateCcw className="w-3 h-3" />
              <span>Claims ({openClaimsCount})</span>
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              onRefresh();
              void loadClaims();
            }}
            className="px-3 py-1.5 bg-[#1d0b11] hover:bg-[#2b1019] border border-[#ffccd5]/15 text-xs text-[#fff0f3] flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${claimsLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {section === 'orders' ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1">
              {STATUS_TABS.map((tab) => {
                const active = statusFilter === tab;
                const TabIcon =
                  tab === 'Pending'
                    ? Clock
                    : tab === 'Shipped'
                    ? Truck
                    : tab === 'Delivered' || tab === 'Confirmed'
                    ? CheckCircle2
                    : tab === 'Cancelled'
                    ? XCircle
                    : Package;
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setStatusFilter(tab)}
                    className={`px-2.5 py-1.5 text-xs font-medium border transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                      active
                        ? 'bg-[#a4133c] text-[#fff0f3] border-[#a4133c]'
                        : 'bg-[#19080e] text-[#e0a8b4] border-[#ffccd5]/12 hover:border-[#ff8fa3]/35'
                    }`}
                  >
                    <TabIcon className="w-3 h-3 shrink-0" />
                    <span>{tab}</span>
                    <span className="font-mono text-[10px] opacity-80">{counts[tab] || 0}</span>
                  </button>
                );
              })}
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#ff8fa3] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search order, name, phone, TID..."
                className="pl-8 pr-3 py-1.5 text-xs bg-[#19080e] border border-[#ffccd5]/15 text-white placeholder-[#e0a8b4]/50 focus:border-[#ff8fa3] focus:outline-none w-56"
              />
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="p-14 text-center border border-dashed border-[#ffccd5]/20 bg-[#19080e]">
              <Package className="w-9 h-9 text-[#ff8fa3]/50 mx-auto mb-3" />
              <p className="text-sm font-medium text-[#fff0f3]">No online orders in this queue</p>
              <p className="text-xs text-[#e0a8b4] mt-1">
                Website orders appear here instantly with automatic stock sync.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              {filtered.map((order) => {
                const actions = NEXT_STATUS_ACTIONS[order.status] || [];
                const busy = updatingId === order.id;

                return (
                  <div
                    key={order.id}
                    className="border border-[#ffccd5]/15 bg-[#1d0b11] p-5 space-y-4 hover:border-[#ff8fa3]/35 transition-colors"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#ffccd5]/12 pb-3">
                      <div>
                        <h3 className="font-mono text-base font-bold text-[#ffb3c1]">
                          {order.orderNumber}
                        </h3>
                        <p className="text-[11px] text-[#e0a8b4] mt-1 flex items-center gap-1.5">
                          <Clock className="w-3 h-3" />
                          <span>{new Date(order.createdAt).toLocaleString()}</span>
                          <span>·</span>
                          <span className={order.paymentMethod === 'BANK_TRANSFER' ? 'text-amber-300 font-semibold' : ''}>
                            {order.paymentMethod === 'COD' ? 'COD' : 'Easypaisa / Bank'}
                          </span>
                        </p>
                      </div>
                      <span
                        className={`px-2.5 py-1 border text-[10px] font-mono font-semibold uppercase ${
                          STATUS_STYLES[order.status] || STATUS_STYLES.Pending
                        }`}
                      >
                        {order.status}
                      </span>
                    </div>

                    {order.paymentMethod === 'BANK_TRANSFER' && (
                      <div
                        className={`px-3.5 py-2.5 rounded-lg border-2 flex flex-wrap items-center justify-between gap-2 ${
                          order.transactionId
                            ? 'bg-amber-500/15 border-amber-400/80 shadow-[0_0_18px_rgba(245,158,11,0.18)]'
                            : 'bg-red-950/35 border-red-400/50'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-amber-300">
                            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              {order.transactionId
                                ? 'Transaction ID Proof (Verify Payment)'
                                : 'No Transaction ID Proof Submitted'}
                            </span>
                          </div>
                          {order.transactionId && (
                            <p className="font-mono text-base font-extrabold text-white tracking-wider mt-0.5 break-all">
                              {order.transactionId}
                            </p>
                          )}
                        </div>
                        {order.transactionId && (
                          <button
                            type="button"
                            onClick={() => {
                              void navigator.clipboard?.writeText(String(order.transactionId));
                              setCopiedTidId(order.id);
                              setTimeout(() => setCopiedTidId((prev) => (prev === order.id ? null : prev)), 1800);
                            }}
                            className="min-h-[30px] px-2.5 rounded-md bg-amber-400 hover:bg-amber-300 text-[#13060a] text-[11px] font-mono font-bold inline-flex items-center gap-1 cursor-pointer shrink-0 transition-colors"
                          >
                            {copiedTidId === order.id ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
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

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[#ffccd5]">
                      <div className="space-y-1">
                        <p className="font-semibold text-[#fff0f3]">{order.customerName}</p>
                        <p className="flex items-center gap-1.5 text-[#e0a8b4]">
                          <Phone className="w-3 h-3 text-[#ff8fa3]" />
                          <span>{order.customerPhone}</span>
                        </p>
                        {order.customerEmail && (
                          <p className="flex items-center gap-1.5 text-[#e0a8b4] truncate">
                            <Mail className="w-3 h-3 text-[#ff8fa3]" />
                            <span className="truncate">{order.customerEmail}</span>
                          </p>
                        )}
                      </div>
                      <div className="flex items-start gap-1.5 text-[#e0a8b4]">
                        <MapPin className="w-3.5 h-3.5 text-[#ff8fa3] shrink-0 mt-0.5" />
                        <span>
                          {order.shippingAddress}, <strong className="text-[#fff0f3]">{order.city}</strong>
                        </span>
                      </div>
                    </div>

                    <div className="bg-[#13060a] border border-[#ffccd5]/10 p-3 space-y-1.5 text-xs">
                      {order.items.map((it) => (
                        <div key={it.id} className="flex items-center justify-between gap-2">
                          <span className="text-[#ffccd5]">
                            <strong className="text-white">{it.fragranceName}</strong> · {it.mlSize}ML × {it.quantity}
                          </span>
                          <span className="font-mono tabular-nums text-[#ffb3c1]">
                            {settings.currencySymbol} {Number(it.subtotal).toLocaleString()}
                          </span>
                        </div>
                      ))}
                      <div className="pt-2 mt-2 border-t border-[#ffccd5]/10 flex items-center justify-between text-[11px]">
                        <span className="text-[#e0a8b4]">Total</span>
                        <span className="font-mono tabular-nums text-sm font-bold text-[#fff0f3]">
                          {settings.currencySymbol} {Number(order.grandTotal).toLocaleString()}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => onPrintOrder(order)}
                        className="px-3 py-1.5 bg-[#2b1019] hover:bg-[#381520] border border-[#ffccd5]/15 text-xs text-[#fff0f3] flex items-center gap-1.5 cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5 text-[#ff8fa3]" />
                        <span>Print Slip</span>
                      </button>

                      <div className="flex flex-wrap items-center gap-2">
                        {actions.map((act) => (
                          <button
                            key={act.next}
                            type="button"
                            disabled={busy}
                            onClick={() => handleTransition(order.id, act.next)}
                            className={`px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer ${
                              act.primary
                                ? 'bg-[#a4133c] hover:bg-[#c9184a] text-[#fff0f3]'
                                : 'bg-red-950/40 hover:bg-red-900/50 border border-red-400/35 text-red-200'
                            }`}
                          >
                            {act.next === 'Cancelled' ? (
                              <XCircle className="w-3.5 h-3.5" />
                            ) : act.next === 'Shipped' ? (
                              <Truck className="w-3.5 h-3.5" />
                            ) : (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            )}
                            <span>{busy ? '...' : act.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      ) : (
        <div className="space-y-4">
          {claims.length === 0 ? (
            <div className="p-14 text-center border border-dashed border-[#ffccd5]/20 bg-[#19080e]">
              <RotateCcw className="w-9 h-9 text-[#ff8fa3]/50 mx-auto mb-3" />
              <p className="text-sm font-medium text-[#fff0f3]">No return or complaint tickets yet</p>
              <p className="text-xs text-[#e0a8b4] mt-1">
                When a customer scans their receipt QR within 7 days and files a claim, it shows up here.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              {claims.map((c) => (
                <div
                  key={c.id}
                  className="border border-[#ffccd5]/15 bg-[#1d0b11] p-5 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3 border-b border-[#ffccd5]/12 pb-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-bold text-[#ffb3c1]">
                          {c.ticketNumber}
                        </span>
                        <span className="text-[10px] font-mono uppercase px-2 py-0.5 bg-[#2b1019] border border-[#ff8fa3]/25 text-[#fff0f3]">
                          {c.type}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#e0a8b4] mt-1">
                        Invoice: <strong className="text-white">{c.invoiceNumber}</strong> ·{' '}
                        {new Date(c.createdAt).toLocaleString()}
                      </p>
                    </div>
                    <select
                      value={c.status}
                      disabled={updatingId === c.id}
                      onChange={(e) =>
                        handleUpdateClaim(c.id, e.target.value as SaleClaimSummary['status'])
                      }
                      className="px-2.5 py-1 text-[11px] font-mono bg-[#13060a] border border-[#ff8fa3]/35 text-[#fff0f3] focus:outline-none cursor-pointer"
                    >
                      {CLAIM_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="text-xs space-y-1.5">
                    <p className="font-semibold text-[#fff0f3]">{c.reason}</p>
                    <p className="text-[#ffccd5]/85 leading-relaxed">{c.message}</p>
                    <p className="text-[#e0a8b4] pt-1">
                      {c.customerName} · <span className="font-mono">{c.contactPhone}</span>
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
