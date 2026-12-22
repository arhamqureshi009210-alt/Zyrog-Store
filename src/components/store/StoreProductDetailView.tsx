import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  Box,
  Image as ImageIcon,
  Minus,
  Plus,
  Truck,
  ShieldCheck,
  Zap,
  Clock,
  Droplets,
  Sparkles,
  Heart,
  Scale,
  Star,
  Bell,
  Loader2,
} from 'lucide-react';
import { ProductReview, StorefrontProduct, WebsiteConfig } from '../../types/storefront';
import { getEnrichedMeta } from '../../utils/fragranceCopy';
import { customerFeaturesApi } from '../../api/customerFeatures';
import { LazyBottle3D } from './LazyBottle3D';
import { SculpturalProductCard } from './SculpturalProductCard';
import { ProductQuickViewModal } from './ProductQuickViewModal';
import { LineRevealHeading } from './StoreMotion';
import PerfumeButton from './PerfumeButton';

interface StoreProductDetailViewProps {
  product: StorefrontProduct;
  allProducts: StorefrontProduct[];
  config: WebsiteConfig;
  isDark?: boolean;
  wishlistIds?: string[];
  isWishlisted?: boolean;
  onToggleWishlist?: (id: string) => void;
  compareIds?: string[];
  isCompared?: boolean;
  onToggleCompare?: (id: string) => void;
  onProductViewed?: (id: string) => void;
  onNavigate: (path: string) => void;
  onAddToCart: (product: StorefrontProduct, ml: number, qty: number, openDrawer?: boolean) => void;
}

export const StoreProductDetailView: React.FC<StoreProductDetailViewProps> = ({
  product,
  allProducts,
  config,
  wishlistIds = [],
  isWishlisted = false,
  onToggleWishlist,
  compareIds = [],
  isCompared = false,
  onToggleCompare,
  onProductViewed,
  onNavigate,
  onAddToCart,
}) => {
  const defaultSize =
    product.sizes.find((s) => s.ml === 30 && s.isAvailable) ||
    product.sizes.find((s) => s.isAvailable) ||
    product.sizes[0];

  const [selectedMl, setSelectedMl] = useState<number>(defaultSize?.ml || 30);
  const [quantity, setQuantity] = useState<number>(1);
  const [viewMode, setViewMode] = useState<'image' | '3d'>('image');
  const [addedFlash, setAddedFlash] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState<StorefrontProduct | null>(null);

  // Restock "Notify Me" state
  const [restockPhone, setRestockPhone] = useState('');
  const [restockEmail, setRestockEmail] = useState('');
  const [restockConsent, setRestockConsent] = useState(false);
  const [restockSubmitting, setRestockSubmitting] = useState(false);
  const [restockFeedback, setRestockFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Verified Reviews state
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [avgRating, setAvgRating] = useState(0);
  const [reviewsLoading, setReviewsLoading] = useState(true);
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [revForm, setRevForm] = useState({
    customerName: '',
    orderReference: '',
    customerPhone: '',
    rating: 5,
    title: '',
    comment: '',
  });
  const [revSubmitting, setRevSubmitting] = useState(false);
  const [revFeedback, setRevFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    const nextDefault =
      product.sizes.find((s) => s.ml === 30 && s.isAvailable) ||
      product.sizes.find((s) => s.isAvailable) ||
      product.sizes[0];
    setSelectedMl(nextDefault?.ml || 30);
    setQuantity(1);
    setViewMode('image');
    setRestockFeedback(null);
    setRevFeedback(null);
    onProductViewed?.(product.id);
  }, [product.id, onProductViewed]);

  useEffect(() => {
    setReviewsLoading(true);
    customerFeaturesApi
      .getProductReviews(product.id)
      .then((res) => {
        setReviews(res.reviews || []);
        setAvgRating(res.averageRating || 0);
      })
      .catch(() => {
        setReviews([]);
        setAvgRating(0);
      })
      .finally(() => setReviewsLoading(false));
  }, [product.id]);

  const meta = getEnrichedMeta(product);
  const activeSize =
    product.sizes.find((s) => s.ml === selectedMl) ||
    defaultSize || { ml: 30, label: '30ML', price: 0, isAvailable: true };

  const requiredMl = activeSize.ml * quantity;
  const maxByStock =
    typeof product.stockMl === 'number'
      ? Math.max(0, Math.floor(product.stockMl / activeSize.ml))
      : 99;
  const inStock =
    product.isAvailable &&
    activeSize.isAvailable &&
    (typeof product.stockMl !== 'number' || product.stockMl >= requiredMl);

  const heartLayerText =
    product.heartNotes && product.heartNotes.length > 0
      ? product.heartNotes.join(' · ')
      : `${meta.scentFamily} · ${meta.occasion}`;

  const related = allProducts.filter((p) => p.id !== product.id).slice(0, 3);

  const handleAdd = (goCheckout = false) => {
    if (!inStock) return;
    onAddToCart(product, activeSize.ml, quantity, !goCheckout);
    if (goCheckout) {
      onNavigate('/checkout');
      return;
    }
    setAddedFlash(true);
    setTimeout(() => setAddedFlash(false), 1800);
  };

  const handleRestockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRestockFeedback(null);
    if (!restockConsent) {
      setRestockFeedback({
        ok: false,
        text: 'Please check the permission box to receive a restock alert.',
      });
      return;
    }
    setRestockSubmitting(true);
    try {
      await customerFeaturesApi.subscribeRestockAlert({
        productId: product.id,
        mlSize: activeSize.ml,
        customerPhone: restockPhone.trim() || undefined,
        customerEmail: restockEmail.trim() || undefined,
        consent: restockConsent,
      });
      setRestockFeedback({
        ok: true,
        text: `Confirmed! We will notify you when ${product.name} (${activeSize.label}) returns in stock.`,
      });
      setRestockPhone('');
      setRestockEmail('');
    } catch (err: any) {
      setRestockFeedback({ ok: false, text: err?.message || 'Unable to save alert.' });
    } finally {
      setRestockSubmitting(false);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRevFeedback(null);
    setRevSubmitting(true);
    try {
      await customerFeaturesApi.submitReview({
        productId: product.id,
        ...revForm,
      });
      setRevFeedback({
        ok: true,
        text: 'Thank you! Your verified purchase review has been received and awaits boutique approval.',
      });
      setRevForm({
        customerName: '',
        orderReference: '',
        customerPhone: '',
        rating: 5,
        title: '',
        comment: '',
      });
      setShowReviewForm(false);
    } catch (err: any) {
      setRevFeedback({
        ok: false,
        text: err?.message || 'Could not verify your order for review.',
      });
    } finally {
      setRevSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12 pb-32 md:pb-16 space-y-12">
      <button
        type="button"
        onClick={() => onNavigate('/shop')}
        className="min-h-[44px] inline-flex items-center gap-2 px-4 rounded-xl bg-white border border-[#062B2F]/15 text-xs font-semibold uppercase tracking-[0.14em] text-[#062B2F] hover:border-[#6C5CE7] cursor-pointer transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Shop</span>
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        {/* Large Bottle Viewer with Shared Layout Transition */}
        <div className="lg:col-span-6 lg:sticky lg:top-24 space-y-3">
          <div className="relative w-full aspect-[4/5] sm:aspect-square lg:h-[560px] lg:aspect-auto rounded-3xl border border-[#062B2F]/14 overflow-hidden bg-[#DCE8E5]">
            <LazyBottle3D
              product={product}
              selectedMl={activeSize.ml}
              onSelectMl={setSelectedMl}
              defaultOpen={viewMode === '3d'}
              layoutId={`product-hero-${product.id}`}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-[#062B2F]/80">
              {viewMode === '3d'
                ? 'Drag to rotate · Scales with bottle volume'
                : 'Studio photograph · Inspect in interactive 3D'}
            </span>
            <div className="inline-flex p-1 rounded-xl bg-white border border-[#062B2F]/15">
              <button
                type="button"
                onClick={() => setViewMode('image')}
                className={`min-h-[38px] flex items-center gap-1.5 px-3 rounded-lg text-xs font-mono cursor-pointer ${
                  viewMode === 'image' ? 'bg-[#062B2F] text-[#E8F1EF] font-semibold' : 'text-[#101819]'
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>Photo</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('3d')}
                className={`min-h-[38px] flex items-center gap-1.5 px-3 rounded-lg text-xs font-mono cursor-pointer ${
                  viewMode === '3d' ? 'bg-[#062B2F] text-[#E8F1EF] font-semibold' : 'text-[#101819]'
                }`}
              >
                <Box className="w-3.5 h-3.5" />
                <span>3D Bottle</span>
              </button>
            </div>
          </div>
        </div>

        {/* Purchase Panel */}
        <div className="lg:col-span-6 space-y-6 rounded-3xl bg-[#F5FAF9] border border-[#062B2F]/12 p-6 sm:p-8">
          <div className="space-y-3 pb-5 border-b border-[#062B2F]/12">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-mono uppercase tracking-[0.14em] text-[#0E5960] font-semibold">
                {meta.categoryLabel} · {meta.scentFamily}
              </span>
              <div className="flex items-center gap-1.5">
                {onToggleWishlist && (
                  <button
                    type="button"
                    onClick={() => onToggleWishlist(product.id)}
                    aria-label={isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
                    className={`min-h-[40px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                      isWishlisted
                        ? 'bg-[#062B2F] text-[#F2A63B] border-[#062B2F]'
                        : 'bg-white border-[#062B2F]/15 text-[#101819]'
                    }`}
                  >
                    <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-[#F2A63B]' : ''}`} />
                    <span>{isWishlisted ? 'Saved' : 'Save'}</span>
                  </button>
                )}
                {onToggleCompare && (
                  <button
                    type="button"
                    onClick={() => onToggleCompare(product.id)}
                    className={`min-h-[40px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                      isCompared
                        ? 'bg-[#6C5CE7] text-white border-[#6C5CE7]'
                        : 'bg-white border-[#062B2F]/15 text-[#101819]'
                    }`}
                  >
                    <Scale className="w-4 h-4" />
                    <span>{isCompared ? 'Compared' : 'Compare'}</span>
                  </button>
                )}
              </div>
            </div>

            <LineRevealHeading
              as="h1"
              lines={[product.name]}
              className="text-4xl sm:text-5xl font-semibold text-[#101819]"
            />
            <p className="text-base font-medium text-[#062B2F]">{meta.tagline}</p>

            {reviews.length > 0 && (
              <div className="flex items-center gap-2 text-xs text-[#062B2F]">
                <Star className="w-4 h-4 fill-[#F2A63B] text-[#F2A63B]" />
                <span className="font-mono font-semibold">{avgRating.toFixed(1)}</span>
                <span>
                  ({reviews.length} verified review{reviews.length !== 1 ? 's' : ''})
                </span>
              </div>
            )}

            <div className="flex items-baseline gap-3 pt-1">
              <span className="text-3xl font-mono tabular-nums font-bold text-[#101819]">
                Rs. {(activeSize.price * quantity).toLocaleString()}
              </span>
              <span className="text-xs font-mono text-[#0E5960] font-semibold">
                {activeSize.label} Extrait de Parfum
              </span>
            </div>
          </div>

          <p className="text-base leading-relaxed text-[#101819]/85">{meta.richDescription}</p>

          {/* 3-Layer Note Pyramid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-4 rounded-2xl bg-white border border-[#062B2F]/10 space-y-1">
              <p className="text-xs font-mono uppercase tracking-wider text-[#F2A63B] font-semibold">
                01 Top Notes
              </p>
              <p className="font-serif text-lg font-semibold text-[#101819]">
                {product.topNotes.join(' · ')}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-white border border-[#062B2F]/10 space-y-1">
              <p className="text-xs font-mono uppercase tracking-wider text-[#6C5CE7] font-semibold">
                02 Heart Accord
              </p>
              <p className="font-serif text-lg font-semibold text-[#101819]">{heartLayerText}</p>
            </div>
            <div className="p-4 rounded-2xl bg-white border border-[#062B2F]/10 space-y-1">
              <p className="text-xs font-mono uppercase tracking-wider text-[#0E5960] font-semibold">
                03 Base Notes
              </p>
              <p className="font-serif text-lg font-semibold text-[#101819]">
                {product.baseNotes.join(' · ')}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#101819]/80">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-[#0E5960]" />
              <span>{meta.occasion}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Droplets className="w-4 h-4 text-[#6C5CE7]" />
              <span>{meta.wearProfile}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-[#F2A63B]" />
              <span>Intensity {meta.intensityLevel}/5</span>
            </span>
          </div>

          {/* Size Selector */}
          <div className="space-y-2.5 pt-1">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="uppercase tracking-wider text-[#101819] font-semibold">
                Select Bottle Size
              </span>
              <span className={inStock ? 'text-emerald-700 font-semibold' : 'text-red-700 font-semibold'}>
                {inStock ? 'In Stock' : 'Out of Stock'}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2.5 p-1.5 rounded-2xl bg-[#E8F1EF]">
              {product.sizes.map((sz) => {
                const selected = sz.ml === activeSize.ml;
                const avail =
                  product.isAvailable &&
                  sz.isAvailable &&
                  (typeof product.stockMl !== 'number' || product.stockMl >= sz.ml);
                return (
                  <button
                    key={sz.ml}
                    type="button"
                    onClick={() => {
                      setSelectedMl(sz.ml);
                      setQuantity(1);
                    }}
                    className={`min-h-[54px] p-3 rounded-xl text-left cursor-pointer transition-colors ${
                      selected
                        ? 'bg-[#062B2F] text-[#E8F1EF]'
                        : 'text-[#101819] hover:bg-white/80'
                    } ${!avail ? 'opacity-55' : ''}`}
                  >
                    <div className="text-xs font-mono font-semibold">{sz.label}</div>
                    <div className="text-xs font-mono tabular-nums mt-0.5">
                      Rs. {sz.price.toLocaleString()}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Add to Bag OR Out-of-Stock Form */}
          {inStock ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-4">
                <div className="inline-flex items-center rounded-xl border border-[#062B2F]/20 bg-white h-[52px] px-1">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label="Decrease quantity"
                    className="min-w-[44px] min-h-[44px] flex items-center justify-center cursor-pointer"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-10 text-center text-sm font-mono tabular-nums font-semibold">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(Math.max(1, maxByStock), q + 1))}
                    aria-label="Increase quantity"
                    className="min-w-[44px] min-h-[44px] flex items-center justify-center cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                <PerfumeButton
                  disabled={!inStock}
                  onClick={() => handleAdd(false)}
                  label={addedFlash ? 'Added to bag ✓' : 'Add to bag'}
                />
              </div>

              <button
                type="button"
                onClick={() => handleAdd(true)}
                className="w-full min-h-[48px] rounded-xl bg-[#F2A63B] hover:bg-[#f5b459] text-[#101819] text-xs font-semibold uppercase tracking-[0.16em] cursor-pointer inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Zap className="w-4 h-4" />
                <span>Buy Now · Rs. {(activeSize.price * quantity).toLocaleString()}</span>
              </button>
            </div>
          ) : (
            <form
              onSubmit={handleRestockSubmit}
              className="rounded-2xl p-5 bg-[#E8F1EF] border border-[#062B2F]/18 space-y-3"
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-[#062B2F]">
                <Bell className="w-4 h-4 text-[#6C5CE7]" />
                <span>Notify Me When {activeSize.label} Is Back in Stock</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="tel"
                  value={restockPhone}
                  onChange={(e) => setRestockPhone(e.target.value)}
                  placeholder="Mobile (03XX 1234567)"
                  className="min-h-[44px] px-3.5 rounded-xl text-sm bg-white border border-[#062B2F]/15 focus:outline-none focus:border-[#6C5CE7]"
                />
                <input
                  type="email"
                  value={restockEmail}
                  onChange={(e) => setRestockEmail(e.target.value)}
                  placeholder="Or Email Address"
                  className="min-h-[44px] px-3.5 rounded-xl text-sm bg-white border border-[#062B2F]/15 focus:outline-none focus:border-[#6C5CE7]"
                />
              </div>
              <label className="flex items-start gap-2.5 text-xs text-[#101819]/80 cursor-pointer">
                <input
                  type="checkbox"
                  checked={restockConsent}
                  onChange={(e) => setRestockConsent(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-[#062B2F]"
                />
                <span>
                  I agree to receive a one-time restock alert from {config.brandName || 'ZYROG'} for{' '}
                  {product.name} ({activeSize.label}).
                </span>
              </label>
              {restockFeedback && (
                <p className={`text-xs ${restockFeedback.ok ? 'text-emerald-700' : 'text-red-700'}`}>
                  {restockFeedback.text}
                </p>
              )}
              <button
                type="submit"
                disabled={restockSubmitting}
                className="min-h-[44px] px-5 rounded-xl bg-[#F2A63B] text-[#101819] text-xs font-semibold uppercase tracking-[0.14em] cursor-pointer disabled:opacity-50 inline-flex items-center gap-2"
              >
                {restockSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Bell className="w-4 h-4" />}
                <span>Notify Me</span>
              </button>
            </form>
          )}

          {/* How to Apply & Delivery */}
          <div className="space-y-3 pt-4 border-t border-[#062B2F]/12 text-sm text-[#101819]/85">
            <div className="p-4 rounded-2xl bg-white border border-[#062B2F]/10 space-y-1">
              <p className="text-xs font-mono uppercase tracking-wider text-[#0E5960] font-semibold">
                How to Apply
              </p>
              <p className="text-sm leading-relaxed">
                Mist lightly 15 cm from clean pulse points (wrists, collarbones, or outer garment). Avoid rubbing wrists together so the opening top notes unfold cleanly.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-white border border-[#062B2F]/10">
                <Truck className="w-4 h-4 text-[#062B2F] shrink-0 mt-0.5" />
                <span>
                  Delivery Rs. {Number(config.shippingFeePkr || 0).toLocaleString()}. Free above Rs.{' '}
                  {Number(config.freeShippingThresholdPkr || 0).toLocaleString()}.
                </span>
              </div>
              <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-white border border-[#062B2F]/10">
                <ShieldCheck className="w-4 h-4 text-[#062B2F] shrink-0 mt-0.5" />
                <span>7-day return/exchange for unopened seals with order or QR receipt.</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Verified Customer Reviews */}
      <section className="rounded-3xl bg-[#F5FAF9] border border-[#062B2F]/12 p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-mono uppercase tracking-[0.18em] text-[#0E5960] font-semibold">
              Verified Purchases Only
            </p>
            <h2 className="font-serif text-3xl font-semibold text-[#101819]">
              Customer Reviews ({reviews.length})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setShowReviewForm((v) => !v)}
            className="min-h-[44px] px-5 rounded-xl bg-white border border-[#062B2F]/20 text-xs font-semibold uppercase tracking-[0.14em] text-[#062B2F] hover:border-[#6C5CE7] cursor-pointer"
          >
            {showReviewForm ? 'Close Review Form' : 'Write a Verified Review'}
          </button>
        </div>

        {revFeedback && (
          <div
            className={`p-4 rounded-xl text-sm ${
              revFeedback.ok
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-300'
                : 'bg-red-50 text-red-800 border border-red-300'
            }`}
          >
            {revFeedback.text}
          </div>
        )}

        {showReviewForm && (
          <form onSubmit={handleReviewSubmit} className="rounded-2xl p-5 bg-[#E8F1EF] space-y-4">
            <p className="text-xs text-[#101819]/80">
              Reviews require your Order Number (e.g. WEB-000001) or POS Invoice Number and matching purchase phone number. Submissions appear after Admin verification.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                required
                value={revForm.customerName}
                onChange={(e) => setRevForm({ ...revForm, customerName: e.target.value })}
                placeholder="Your Name *"
                className="min-h-[44px] px-3.5 rounded-xl text-sm bg-white border border-[#062B2F]/15"
              />
              <input
                type="text"
                required
                value={revForm.orderReference}
                onChange={(e) => setRevForm({ ...revForm, orderReference: e.target.value.toUpperCase() })}
                placeholder="Order # or Invoice # *"
                className="min-h-[44px] px-3.5 rounded-xl text-sm font-mono bg-white border border-[#062B2F]/15"
              />
              <input
                type="tel"
                required
                value={revForm.customerPhone}
                onChange={(e) => setRevForm({ ...revForm, customerPhone: e.target.value })}
                placeholder="Purchase Phone (03XX...) *"
                className="min-h-[44px] px-3.5 rounded-xl text-sm bg-white border border-[#062B2F]/15"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <select
                value={revForm.rating}
                onChange={(e) => setRevForm({ ...revForm, rating: Number(e.target.value) })}
                aria-label="Rating out of 5"
                className="min-h-[44px] px-3.5 rounded-xl text-sm bg-white border border-[#062B2F]/15"
              >
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>
                    {n} / 5 Stars
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={revForm.title}
                onChange={(e) => setRevForm({ ...revForm, title: e.target.value })}
                placeholder="Headline (optional)"
                className="min-h-[44px] px-3.5 rounded-xl text-sm bg-white border border-[#062B2F]/15"
              />
            </div>

            <textarea
              required
              rows={3}
              value={revForm.comment}
              onChange={(e) => setRevForm({ ...revForm, comment: e.target.value })}
              placeholder="Share how this fragrance wears and projects for you..."
              className="w-full p-3.5 rounded-xl text-sm bg-white border border-[#062B2F]/15"
            />

            <button
              type="submit"
              disabled={revSubmitting}
              className="min-h-[44px] px-6 rounded-xl bg-[#F2A63B] text-[#101819] text-xs font-semibold uppercase tracking-[0.14em] cursor-pointer disabled:opacity-50"
            >
              {revSubmitting ? 'Verifying...' : 'Submit Verified Review'}
            </button>
          </form>
        )}

        {reviewsLoading ? (
          <p className="text-sm text-[#101819]/70">Loading verified reviews...</p>
        ) : reviews.length === 0 ? (
          <p className="text-sm text-[#101819]/75">
            No approved buyer reviews yet. Customers who have purchased {product.name} can leave the first verified review using their Order or Invoice number.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {reviews.map((rev) => (
              <article
                key={rev.id}
                className="p-5 rounded-2xl bg-white border border-[#062B2F]/10 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    {Array.from({ length: rev.rating }).map((_, idx) => (
                      <Star key={idx} className="w-3.5 h-3.5 fill-[#F2A63B] text-[#F2A63B]" />
                    ))}
                  </div>
                  <span className="text-xs font-mono text-emerald-700 font-semibold">
                    Verified Buyer
                  </span>
                </div>
                <h3 className="font-semibold text-sm text-[#101819]">{rev.title}</h3>
                <p className="text-sm text-[#101819]/80 leading-relaxed">{rev.comment}</p>
                <p className="text-xs text-[#101819]/60 pt-1">
                  {rev.customerName} · {new Date(rev.createdAt).toLocaleDateString()}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Related Perfumes */}
      {related.length > 0 && (
        <section className="space-y-6 pt-4">
          <div className="space-y-1">
            <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#0E5960] font-semibold">
              Continue Exploring
            </p>
            <h2 className="font-serif text-3xl font-semibold text-[#101819]">Related Perfumes</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
            {related.map((p) => (
              <SculpturalProductCard
                key={p.id}
                product={p}
                isWishlisted={wishlistIds.includes(p.id)}
                onToggleWishlist={onToggleWishlist}
                isCompared={compareIds.includes(p.id)}
                onToggleCompare={onToggleCompare}
                onNavigate={onNavigate}
                onAddToCart={(prod, ml, qty) => onAddToCart(prod, ml, qty || 1, true)}
                onQuickView={setQuickViewProduct}
              />
            ))}
          </div>
        </section>
      )}

      {/* Mobile Sticky "Add to bag" Bar with PerfumeButton */}
      <div className="md:hidden fixed inset-x-3 bottom-3 z-30 rounded-2xl bg-[#E8F1EF] border border-[#062B2F]/25 px-4 py-2 shadow-xl flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs font-mono text-[#0E5960] truncate">
            {activeSize.label} · {product.name}
          </div>
          <div className="text-base font-mono tabular-nums font-bold text-[#101819]">
            Rs. {(activeSize.price * quantity).toLocaleString()}
          </div>
        </div>
        <PerfumeButton
          compact
          disabled={!inStock}
          onClick={() => handleAdd(false)}
          label={inStock ? 'Add to bag' : 'Out of Stock'}
        />
      </div>

      <ProductQuickViewModal
        product={quickViewProduct}
        onClose={() => setQuickViewProduct(null)}
        onNavigate={onNavigate}
        onAddToCart={(prod, ml, qty) => onAddToCart(prod, ml, qty || 1, true)}
      />
    </div>
  );
};
