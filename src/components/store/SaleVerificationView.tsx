import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  Clock,
  AlertCircle,
  CheckCircle2,
  Loader2,
  MessageSquare,
  RotateCcw,
  Receipt,
  ArrowRight,
  Phone,
  RefreshCw,
} from 'lucide-react';
import { salesApi, VerifiedSaleResponse, SaleClaimSummary } from '../../api/sales';
import { StorefrontProduct } from '../../types/storefront';
import { ProductCard } from './StoreHomeView';
import { MistButton } from './MistButton';

interface SaleVerificationViewProps {
  invoiceCode: string;
  products: StorefrontProduct[];
  onNavigate: (path: string) => void;
  onAddToCart: (product: StorefrontProduct, ml: number, qty?: number) => void;
}

const CLAIM_REASONS = [
  'Damaged or leaking bottle',
  'Defective atomizer / spray',
  'Wrong fragrance or size received',
  'Exchange for another scent / size',
  'Quality or scent concern',
  'Other complaint',
];

export const SaleVerificationView: React.FC<SaleVerificationViewProps> = ({
  invoiceCode,
  products,
  onNavigate,
  onAddToCart,
}) => {
  const [data, setData] = useState<VerifiedSaleResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [claimType, setClaimType] = useState<'return' | 'exchange' | 'complaint'>('return');
  const [reason, setReason] = useState<string>(CLAIM_REASONS[0]);
  const [message, setMessage] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedClaim, setSubmittedClaim] = useState<SaleClaimSummary | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    setSubmittedClaim(null);
    salesApi
      .verifyReceipt(invoiceCode)
      .then((res) => {
        if (!active) return;
        setData(res);
      })
      .catch((err: any) => {
        if (!active) return;
        setError(err?.message || 'We could not find a verified receipt matching this code.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [invoiceCode]);

  const handleSubmitClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setSubmitting(true);
    try {
      const created = await salesApi.submitClaim(invoiceCode, {
        type: claimType,
        reason,
        message: message.trim(),
        contactPhone: contactPhone.trim(),
      });
      setSubmittedClaim(created);
      setData((prev) =>
        prev ? { ...prev, claims: [created, ...prev.claims] } : prev
      );
      setMessage('');
      setContactPhone('');
    } catch (err: any) {
      setSubmitError(err?.message || 'Could not submit your request. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-5 md:px-10 py-10 md:py-16 space-y-16">
      <div className="max-w-3xl mx-auto space-y-6">
        {loading ? (
          <div className="rounded-[2rem] p-16 text-center bg-white dark:bg-[#19080e] border border-[#590d22]/10 dark:border-[#ffccd5]/12 space-y-3">
            <Loader2 className="w-7 h-7 animate-spin mx-auto text-[#a4133c] dark:text-[#ff8fa3]" />
            <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#800f2f] dark:text-[#ffb3c1]">
              Verifying Receipt {invoiceCode.toUpperCase()}...
            </p>
          </div>
        ) : error || !data ? (
          <div className="rounded-[2rem] p-10 sm:p-12 text-center bg-white dark:bg-[#19080e] border border-[#a4133c]/25 space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-[#fff0f3] dark:bg-[#2a0f18] flex items-center justify-center text-[#a4133c] dark:text-[#ff8fa3]">
              <AlertCircle className="w-7 h-7" />
            </div>
            <h1 className="font-serif text-3xl font-medium text-[#2b0b15] dark:text-[#fff0f3]">
              Receipt Not Verified
            </h1>
            <p className="text-sm text-[#590d22]/75 dark:text-[#ffccd5]/75 max-w-md mx-auto">
              {error}
            </p>
            <MistButton
              variant="primary"
              onClick={() => onNavigate('/support')}
              className="rounded-xl px-6 py-3 text-[11px] font-semibold uppercase tracking-[0.18em]"
            >
              <Phone className="w-3.5 h-3.5" />
              <span>Contact Support</span>
            </MistButton>
          </div>
        ) : (
          <>
            {/* Verified Receipt Dossier */}
            <div className="rounded-[2rem] bg-white dark:bg-[#19080e] border border-[#590d22]/10 dark:border-[#ffccd5]/12 shadow-[0_18px_50px_-28px_rgba(89,13,34,0.28)] overflow-hidden">
              <div className="bg-[#590d22] text-[#fff0f3] dark:bg-[#260912] px-6 sm:px-8 py-6 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-[#a4133c] flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-6 h-6 text-[#fff0f3]" />
                  </div>
                  <div>
                    <p className="text-[10px] font-mono uppercase tracking-[0.22em] text-[#ffccd5]">
                      Authentic {data.storeName} Purchase
                    </p>
                    <h1 className="font-serif text-2xl sm:text-3xl font-medium tracking-wide">
                      Verified Sale · {data.invoiceNumber}
                    </h1>
                  </div>
                </div>
                <span className="px-3.5 py-1.5 rounded-full bg-[#fff0f3] text-[#590d22] text-[10px] font-mono font-semibold uppercase tracking-[0.16em]">
                  {data.isWithinReturnWindow
                    ? `${data.daysRemaining}d Return Window`
                    : 'Window Closed'}
                </span>
              </div>

              <div className="p-6 sm:p-8 space-y-6">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  {[
                    { label: 'Date', value: new Date(data.createdAt).toLocaleDateString() },
                    { label: 'Channel', value: data.source },
                    {
                      label: 'Customer',
                      value: `${data.customerFirstName}${data.phoneHint ? ` (${data.phoneHint})` : ''}`,
                    },
                    { label: 'Payment', value: data.paymentMethod },
                  ].map((meta) => (
                    <div
                      key={meta.label}
                      className="rounded-2xl p-3.5 bg-[#fff7f8] dark:bg-[#220b12]"
                    >
                      <p className="text-[10px] font-mono uppercase tracking-wider text-[#800f2f] dark:text-[#ff8fa3]">
                        {meta.label}
                      </p>
                      <p className="font-semibold mt-0.5 text-[#2b0b15] dark:text-[#fff0f3]">
                        {meta.value}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Line Items */}
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.22em] text-[#800f2f] dark:text-[#ffb3c1]">
                    <Receipt className="w-3.5 h-3.5" />
                    <span>Purchased Products</span>
                  </div>
                  <div className="space-y-2">
                    {data.items.map((item, idx) => (
                      <div
                        key={idx}
                        className="rounded-2xl px-4 py-3.5 bg-[#fff7f8] dark:bg-[#220b12] flex items-center justify-between gap-4 text-xs sm:text-sm"
                      >
                        <div>
                          <p className="font-semibold text-[#2b0b15] dark:text-[#fff0f3]">
                            {item.name}
                          </p>
                          <p className="text-[11px] font-mono text-[#590d22]/70 dark:text-[#ffccd5]/70">
                            {item.mlSize}ML · {item.bottleLabel} · Qty {item.quantity}
                          </p>
                        </div>
                        <span className="font-mono font-semibold tabular-nums text-[#2b0b15] dark:text-[#fff0f3]">
                          Rs. {item.subtotal.toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Totals */}
                <div className="flex flex-col items-end space-y-1.5 text-xs sm:text-sm">
                  {data.discountAmount > 0 && (
                    <div className="w-full sm:w-64 flex justify-between text-[#590d22]/80 dark:text-[#ffccd5]/80">
                      <span>Discount</span>
                      <span className="font-mono">- Rs. {data.discountAmount.toLocaleString()}</span>
                    </div>
                  )}
                  {data.taxAmount > 0 && (
                    <div className="w-full sm:w-64 flex justify-between text-[#590d22]/80 dark:text-[#ffccd5]/80">
                      <span>Tax</span>
                      <span className="font-mono">Rs. {data.taxAmount.toLocaleString()}</span>
                    </div>
                  )}
                  <div className="w-full sm:w-64 flex justify-between pt-2.5 border-t border-[#590d22]/12 dark:border-[#ffccd5]/12 text-base font-semibold text-[#590d22] dark:text-[#fff0f3]">
                    <span>Total Paid</span>
                    <span className="font-mono tabular-nums">
                      Rs. {data.grandTotal.toLocaleString()}
                    </span>
                  </div>
                </div>

                <p className="text-[11px] text-[#590d22]/70 dark:text-[#ffccd5]/70 border-t border-[#590d22]/10 dark:border-[#ffccd5]/10 pt-4">
                  {data.returnPolicy}
                </p>
              </div>
            </div>

            {/* Existing Claims History */}
            {data.claims.length > 0 && (
              <div className="rounded-3xl bg-white dark:bg-[#19080e] border border-[#590d22]/10 dark:border-[#ffccd5]/12 p-6 sm:p-7 space-y-3">
                <h2 className="font-serif text-2xl font-medium text-[#2b0b15] dark:text-[#fff0f3]">
                  Logged Support Requests
                </h2>
                <div className="space-y-2.5">
                  {data.claims.map((c) => (
                    <div
                      key={c.id}
                      className="rounded-2xl p-4 bg-[#fff5f7] dark:bg-[#240d15] flex flex-wrap items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <span className="font-mono font-semibold text-[#800f2f] dark:text-[#ffb3c1]">
                          {c.ticketNumber}
                        </span>
                        <span className="mx-2 text-[#590d22]/40">·</span>
                        <span className="uppercase tracking-wider font-medium text-[#2b0b15] dark:text-[#fff0f3]">
                          {c.type}
                        </span>
                        <p className="text-[#590d22]/75 dark:text-[#ffccd5]/75 mt-0.5">{c.reason}</p>
                        {c.staffNotes && (
                          <p className="text-[#800f2f] dark:text-[#ff8fa3] mt-1">
                            Boutique Note: {c.staffNotes}
                          </p>
                        )}
                      </div>
                      <span className="px-3 py-1 rounded-full text-[10px] font-mono uppercase bg-[#590d22] text-[#fff0f3] dark:bg-[#a4133c]">
                        {c.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 7-Day Return / Exchange / Complaint Form */}
            <div className="rounded-[2rem] bg-white dark:bg-[#19080e] border border-[#590d22]/10 dark:border-[#ffccd5]/12 shadow-[0_14px_40px_-24px_rgba(89,13,34,0.2)] p-6 sm:p-8 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-2 text-[#a4133c] dark:text-[#ff8fa3]">
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span className="text-[10px] font-mono uppercase tracking-[0.22em]">
                      7-Day Buyer Protection
                    </span>
                  </div>
                  <h2 className="font-serif text-3xl font-medium text-[#2b0b15] dark:text-[#fff0f3]">
                    Returns, Exchanges &amp; Complaints
                  </h2>
                </div>
                <div className="px-3 py-1.5 rounded-full bg-[#fff0f3] dark:bg-[#2a0f18] inline-flex items-center gap-1.5 text-[10px] font-mono text-[#800f2f] dark:text-[#ffb3c1]">
                  <Clock className="w-3.5 h-3.5" />
                  <span>
                    {data.isWithinReturnWindow
                      ? `Eligible until ${new Date(data.expiresAt).toLocaleDateString()}`
                      : `Expired on ${new Date(data.expiresAt).toLocaleDateString()}`}
                  </span>
                </div>
              </div>

              {submittedClaim && (
                <div className="rounded-2xl p-4 border border-emerald-600/25 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200 text-xs flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <strong>Request Submitted ({submittedClaim.ticketNumber}).</strong> Our care team has logged your {submittedClaim.type} request and will contact you shortly.
                  </div>
                </div>
              )}

              {data.isWithinReturnWindow ? (
                <form onSubmit={handleSubmitClaim} className="space-y-4">
                  <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[#fff0f3] dark:bg-[#240d15]">
                    {([
                      { id: 'return', label: 'Return', Icon: RotateCcw },
                      { id: 'exchange', label: 'Exchange', Icon: RefreshCw },
                      { id: 'complaint', label: 'Complaint', Icon: MessageSquare },
                    ] as const).map(({ id, label, Icon }) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setClaimType(id)}
                        className={`py-2.5 rounded-xl text-[11px] font-semibold uppercase tracking-[0.14em] transition-all cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                          claimType === id
                            ? 'bg-[#590d22] text-[#fff0f3] dark:bg-[#a4133c] shadow-sm'
                            : 'text-[#590d22] dark:text-[#ffccd5]/80 hover:bg-white/60 dark:hover:bg-[#33111c]'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span>{label}</span>
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[10px] font-mono uppercase tracking-wider text-[#800f2f] dark:text-[#ffb3c1] mb-1.5">
                        Reason
                      </label>
                      <select
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        className="w-full px-4 py-3 rounded-xl text-sm bg-[#fff7f8] dark:bg-[#12060a] border border-[#590d22]/15 dark:border-[#ffccd5]/15 text-[#2b0b15] dark:text-[#fff0f3] focus:outline-none focus:border-[#a4133c]"
                      >
                        {CLAIM_REASONS.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-mono uppercase tracking-wider text-[#800f2f] dark:text-[#ffb3c1] mb-1.5">
                        Contact Phone *
                      </label>
                      <div className="relative">
                        <Phone className="w-3.5 h-3.5 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#a4133c] dark:text-[#ff8fa3]" />
                        <input
                          type="tel"
                          required
                          value={contactPhone}
                          onChange={(e) => setContactPhone(e.target.value)}
                          placeholder="0300-1234567"
                          className="w-full pl-10 pr-4 py-3 rounded-xl text-sm bg-[#fff7f8] dark:bg-[#12060a] border border-[#590d22]/15 dark:border-[#ffccd5]/15 text-[#2b0b15] dark:text-[#fff0f3] focus:outline-none focus:border-[#a4133c]"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-mono uppercase tracking-wider text-[#800f2f] dark:text-[#ffb3c1] mb-1.5">
                      Details *
                    </label>
                    <textarea
                      required
                      rows={3}
                      minLength={10}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Briefly describe the issue or exchange you need..."
                      className="w-full px-4 py-3 rounded-xl text-sm bg-[#fff7f8] dark:bg-[#12060a] border border-[#590d22]/15 dark:border-[#ffccd5]/15 text-[#2b0b15] dark:text-[#fff0f3] focus:outline-none focus:border-[#a4133c]"
                    />
                  </div>

                  {submitError && (
                    <p className="text-xs text-[#a4133c] dark:text-[#ff8fa3] font-medium">
                      {submitError}
                    </p>
                  )}

                  <MistButton
                    type="submit"
                    variant="primary"
                    disabled={submitting}
                    className="w-full sm:w-auto rounded-xl px-7 py-3.5 text-[11px] font-semibold uppercase tracking-[0.18em]"
                  >
                    {submitting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <MessageSquare className="w-3.5 h-3.5" />
                    )}
                    <span>Submit {claimType} Request</span>
                  </MistButton>
                </form>
              ) : (
                <div className="rounded-2xl p-5 bg-[#fff5f7] dark:bg-[#240d15] text-xs text-[#590d22] dark:text-[#ffccd5] space-y-2">
                  <p className="font-semibold">
                    The 7-day return &amp; complaint window for this receipt has passed.
                  </p>
                  <p>
                    For special inquiries or authenticity questions, reach our boutique team at{' '}
                    <strong>{data.storePhone}</strong>.
                  </p>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Purchase More Products Catalog Below */}
      {products.length > 0 && (
        <section className="pt-4 space-y-7">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <p className="text-[10px] font-mono uppercase tracking-[0.26em] text-[#a4133c] dark:text-[#ff8fa3]">
                Explore More
              </p>
              <h2 className="font-serif text-3xl md:text-4xl font-medium text-[#2b0b15] dark:text-[#fff0f3]">
                Shop More from ZYROG
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/shop')}
              className="self-start sm:self-auto px-4 py-2 rounded-xl bg-[#fff0f3] dark:bg-[#2a0f18] inline-flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.16em] text-[#590d22] dark:text-[#ffccd5] hover:bg-[#ffccd5]/55 transition-colors cursor-pointer"
            >
              <span>View Full Collection</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {products.slice(0, 4).map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onNavigate={onNavigate}
                onAddToCart={onAddToCart}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
