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
import { SculpturalProductCard } from './SculpturalProductCard';
import { LineRevealHeading } from './StoreMotion';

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
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-16 space-y-16">
      <div className="max-w-3xl mx-auto space-y-6">
        {loading ? (
          <div className="rounded-3xl p-16 text-center bg-white border border-[#062B2F]/12 space-y-3">
            <Loader2 className="w-7 h-7 animate-spin mx-auto text-[#6C5CE7]" />
            <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#0E5960]">
              Verifying Receipt {invoiceCode.toUpperCase()}...
            </p>
          </div>
        ) : error || !data ? (
          <div className="rounded-3xl p-10 sm:p-12 text-center bg-white border border-[#062B2F]/15 space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-[#E8F1EF] flex items-center justify-center text-[#062B2F]">
              <AlertCircle className="w-7 h-7 text-[#6C5CE7]" />
            </div>
            <h1 className="font-serif text-3xl font-semibold text-[#101819]">
              Receipt Not Verified
            </h1>
            <p className="text-base text-[#101819]/75 max-w-md mx-auto">
              {error}
            </p>
            <button
              type="button"
              onClick={() => onNavigate('/support')}
              className="min-h-[44px] rounded-xl px-6 bg-[#F2A63B] hover:bg-[#f5b459] text-[#101819] text-xs font-semibold uppercase tracking-[0.14em] inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              <Phone className="w-4 h-4" />
              <span>Contact Support</span>
            </button>
          </div>
        ) : (
          <>
            {/* Verified Receipt Dossier */}
            <div className="rounded-3xl bg-white border border-[#062B2F]/12 overflow-hidden">
              <div className="bg-[#062B2F] text-[#E8F1EF] px-6 sm:px-8 py-6 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-[#0E5960] flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-6 h-6 text-[#F2A63B]" />
                  </div>
                  <div>
                    <p className="text-xs font-mono uppercase tracking-[0.18em] text-[#F2A63B]">
                      Authentic {data.storeName} Purchase
                    </p>
                    <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-white">
                      Verified Sale · {data.invoiceNumber}
                    </h1>
                  </div>
                </div>
                <span className="px-3.5 py-1.5 rounded-lg bg-[#F2A63B] text-[#101819] text-xs font-mono font-semibold uppercase tracking-[0.12em]">
                  {data.isWithinReturnWindow
                    ? `${data.daysRemaining}d Return Window`
                    : 'Window Closed'}
                </span>
              </div>

              <div className="p-6 sm:p-8 space-y-6">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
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
                      className="rounded-2xl p-3.5 bg-[#F5FAF9] border border-[#062B2F]/10"
                    >
                      <p className="text-xs font-mono uppercase tracking-wider text-[#0E5960]">
                        {meta.label}
                      </p>
                      <p className="font-semibold mt-0.5 text-[#101819]">
                        {meta.value}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Line Items */}
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-[0.18em] text-[#0E5960] font-semibold">
                    <Receipt className="w-4 h-4 text-[#6C5CE7]" />
                    <span>Purchased Products</span>
                  </div>
                  <div className="space-y-2">
                    {data.items.map((item, idx) => (
                      <div
                        key={idx}
                        className="rounded-2xl px-4 py-3.5 bg-[#F5FAF9] border border-[#062B2F]/10 flex items-center justify-between gap-4 text-sm"
                      >
                        <div>
                          <p className="font-semibold text-[#101819]">
                            {item.name}
                          </p>
                          <p className="text-xs font-mono text-[#101819]/65">
                            {item.mlSize}ML · {item.bottleLabel} · Qty {item.quantity}
                          </p>
                        </div>
                        <span className="font-mono font-semibold tabular-nums text-[#062B2F]">
                          Rs. {item.subtotal.toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Totals */}
                <div className="flex flex-col items-end space-y-1.5 text-sm">
                  {data.discountAmount > 0 && (
                    <div className="w-full sm:w-64 flex justify-between text-[#101819]/75">
                      <span>Discount</span>
                      <span className="font-mono">- Rs. {data.discountAmount.toLocaleString()}</span>
                    </div>
                  )}
                  {data.taxAmount > 0 && (
                    <div className="w-full sm:w-64 flex justify-between text-[#101819]/75">
                      <span>Tax</span>
                      <span className="font-mono">Rs. {data.taxAmount.toLocaleString()}</span>
                    </div>
                  )}
                  <div className="w-full sm:w-64 flex justify-between pt-2.5 border-t border-[#062B2F]/12 text-base font-semibold text-[#062B2F]">
                    <span>Total Paid</span>
                    <span className="font-mono tabular-nums">
                      Rs. {data.grandTotal.toLocaleString()}
                    </span>
                  </div>
                </div>

                <p className="text-xs text-[#101819]/70 border-t border-[#062B2F]/10 pt-4">
                  {data.returnPolicy}
                </p>
              </div>
            </div>

            {/* Existing Claims History */}
            {data.claims.length > 0 && (
              <div className="rounded-3xl bg-white border border-[#062B2F]/12 p-6 sm:p-7 space-y-3">
                <h2 className="font-serif text-2xl font-semibold text-[#101819]">
                  Logged Support Requests
                </h2>
                <div className="space-y-2.5">
                  {data.claims.map((c) => (
                    <div
                      key={c.id}
                      className="rounded-2xl p-4 bg-[#F5FAF9] border border-[#062B2F]/10 flex flex-wrap items-center justify-between gap-3 text-sm"
                    >
                      <div>
                        <span className="font-mono font-semibold text-[#062B2F]">
                          {c.ticketNumber}
                        </span>
                        <span className="mx-2 text-[#101819]/35">·</span>
                        <span className="uppercase tracking-wider font-medium text-[#101819]">
                          {c.type}
                        </span>
                        <p className="text-[#101819]/75 mt-0.5">{c.reason}</p>
                        {c.staffNotes && (
                          <p className="text-[#6C5CE7] mt-1 font-medium">
                            Boutique Note: {c.staffNotes}
                          </p>
                        )}
                      </div>
                      <span className="px-3 py-1 rounded-lg text-xs font-mono uppercase bg-[#062B2F] text-[#E8F1EF]">
                        {c.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 7-Day Return / Exchange / Complaint Form */}
            <div className="rounded-3xl bg-white border border-[#062B2F]/12 p-6 sm:p-8 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-2 text-[#6C5CE7]">
                    <RotateCcw className="w-4 h-4" />
                    <span className="text-xs font-mono uppercase tracking-[0.18em] font-semibold">
                      7-Day Buyer Protection
                    </span>
                  </div>
                  <h2 className="font-serif text-3xl font-semibold text-[#101819]">
                    Returns, Exchanges &amp; Complaints
                  </h2>
                </div>
                <div className="px-3.5 py-1.5 rounded-lg bg-[#E8F1EF] inline-flex items-center gap-1.5 text-xs font-mono text-[#062B2F]">
                  <Clock className="w-3.5 h-3.5 text-[#6C5CE7]" />
                  <span>
                    {data.isWithinReturnWindow
                      ? `Eligible until ${new Date(data.expiresAt).toLocaleDateString()}`
                      : `Expired on ${new Date(data.expiresAt).toLocaleDateString()}`}
                  </span>
                </div>
              </div>

              {submittedClaim && (
                <div className="rounded-2xl p-4 border border-[#062B2F]/25 bg-[#E8F1EF] text-[#062B2F] text-sm flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#062B2F]" />
                  <div>
                    <strong>Request Submitted ({submittedClaim.ticketNumber}).</strong> Our care team has logged your {submittedClaim.type} request and will contact you shortly.
                  </div>
                </div>
              )}

              {data.isWithinReturnWindow ? (
                <form onSubmit={handleSubmitClaim} className="space-y-4">
                  <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[#E8F1EF]">
                    {([
                      { id: 'return', label: 'Return', Icon: RotateCcw },
                      { id: 'exchange', label: 'Exchange', Icon: RefreshCw },
                      { id: 'complaint', label: 'Complaint', Icon: MessageSquare },
                    ] as const).map(({ id, label, Icon }) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setClaimType(id)}
                        className={`min-h-[44px] rounded-xl text-xs font-semibold uppercase tracking-[0.12em] transition-all cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                          claimType === id
                            ? 'bg-[#062B2F] text-[#E8F1EF]'
                            : 'text-[#101819] hover:bg-white'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{label}</span>
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-mono uppercase tracking-wider text-[#0E5960] font-semibold mb-1.5">
                        Reason
                      </label>
                      <select
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        className="w-full min-h-[48px] px-4 rounded-xl text-sm bg-[#F5FAF9] border border-[#062B2F]/18 text-[#101819] focus:outline-none focus:border-[#6C5CE7]"
                      >
                        {CLAIM_REASONS.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-mono uppercase tracking-wider text-[#0E5960] font-semibold mb-1.5">
                        Contact Phone *
                      </label>
                      <div className="relative">
                        <Phone className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#062B2F]" />
                        <input
                          type="tel"
                          required
                          value={contactPhone}
                          onChange={(e) => setContactPhone(e.target.value)}
                          placeholder="0300-1234567"
                          className="w-full min-h-[48px] pl-10 pr-4 rounded-xl text-sm bg-[#F5FAF9] border border-[#062B2F]/18 text-[#101819] focus:outline-none focus:border-[#6C5CE7]"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-mono uppercase tracking-wider text-[#0E5960] font-semibold mb-1.5">
                      Details *
                    </label>
                    <textarea
                      required
                      rows={3}
                      minLength={10}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Briefly describe the issue or exchange you need..."
                      className="w-full p-4 rounded-xl text-sm bg-[#F5FAF9] border border-[#062B2F]/18 text-[#101819] focus:outline-none focus:border-[#6C5CE7]"
                    />
                  </div>

                  {submitError && (
                    <p className="text-sm text-red-700 font-medium">{submitError}</p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full sm:w-auto min-h-[48px] rounded-xl px-7 bg-[#F2A63B] hover:bg-[#f5b459] text-[#101819] text-xs font-semibold uppercase tracking-[0.14em] inline-flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-50"
                  >
                    {submitting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <MessageSquare className="w-4 h-4" />
                    )}
                    <span>Submit {claimType} Request</span>
                  </button>
                </form>
              ) : (
                <div className="rounded-2xl p-5 bg-[#F5FAF9] border border-[#062B2F]/12 text-sm text-[#101819] space-y-2">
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
              <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#0E5960] font-semibold">
                Explore More
              </p>
              <LineRevealHeading
                as="h2"
                lines={['Shop More from ZYROG']}
                className="text-3xl md:text-4xl font-semibold text-[#101819]"
              />
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/shop')}
              className="min-h-[44px] self-start sm:self-auto px-5 rounded-xl bg-[#062B2F] hover:bg-[#0E5960] inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#E8F1EF] transition-colors cursor-pointer"
            >
              <span>View Full Collection</span>
              <ArrowRight className="w-4 h-4 text-[#F2A63B]" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {products.slice(0, 4).map((product) => (
              <SculpturalProductCard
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
