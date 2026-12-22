import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  Box,
  Image as ImageIcon,
  Minus,
  Plus,
  Check,
  Truck,
  ShieldCheck,
  ShoppingBag,
  Zap,
  Clock,
  Droplets,
  Sparkles,
} from 'lucide-react';
import { StorefrontProduct, WebsiteConfig } from '../../types/storefront';
import { getEnrichedMeta } from '../../utils/fragranceCopy';
import { ProductVisual } from './ProductVisual';
import { ZyrogBottle3D } from './ZyrogBottle3D';
import { SculpturalProductCard } from './SculpturalProductCard';
import { ProductQuickViewModal } from './ProductQuickViewModal';
import { MistButton } from './MistButton';

interface StoreProductDetailViewProps {
  product: StorefrontProduct;
  allProducts: StorefrontProduct[];
  config: WebsiteConfig;
  isDark: boolean;
  onNavigate: (path: string) => void;
  onAddToCart: (product: StorefrontProduct, ml: number, qty: number, openDrawer?: boolean) => void;
}

export const StoreProductDetailView: React.FC<StoreProductDetailViewProps> = ({
  product,
  allProducts,
  config,
  isDark,
  onNavigate,
  onAddToCart,
}) => {
  const defaultSize =
    product.sizes.find((s) => s.ml === 30 && s.isAvailable) ||
    product.sizes.find((s) => s.isAvailable) ||
    product.sizes[0];

  const [selectedMl, setSelectedMl] = useState<number>(defaultSize?.ml || 30);
  const [quantity, setQuantity] = useState<number>(1);
  const [viewMode, setViewMode] = useState<'image' | '3d'>('3d');
  const [addedFlash, setAddedFlash] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState<StorefrontProduct | null>(null);

  useEffect(() => {
    const nextDefault =
      product.sizes.find((s) => s.ml === 30 && s.isAvailable) ||
      product.sizes.find((s) => s.isAvailable) ||
      product.sizes[0];
    setSelectedMl(nextDefault?.ml || 30);
    setQuantity(1);
    setViewMode('3d');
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

  const related = allProducts.filter((p) => p.id !== product.id).slice(0, 4);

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

  return (
    <div className="max-w-7xl mx-auto px-5 md:px-10 py-10 md:py-14 pb-28 md:pb-16">
      <button
        type="button"
        onClick={() => onNavigate('/shop')}
        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white dark:bg-[#1c0910] border border-[#590d22]/12 dark:border-[#ffccd5]/12 text-[11px] font-medium uppercase tracking-[0.16em] text-[#590d22] dark:text-[#ffccd5] hover:border-[#a4133c] mb-8 cursor-pointer transition-colors"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Back to Collection</span>
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        {/* Sticky Sculptural Gallery / 3D Viewer */}
        <div className="lg:col-span-6 lg:sticky lg:top-24 space-y-3">
          <div className="relative w-full aspect-[4/5] sm:aspect-square lg:h-[560px] lg:aspect-auto rounded-[2rem] border border-[#590d22]/12 dark:border-[#ffccd5]/12 overflow-hidden bg-[#19080e] shadow-xl">
            {viewMode === '3d' ? (
              <ZyrogBottle3D
                product={product}
                selectedMl={activeSize.ml}
                onSelectMl={setSelectedMl}
                isDark={isDark}
              />
            ) : (
              <ProductVisual product={product} priority />
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <span className="text-[11px] text-[#800f2f] dark:text-[#ffb3c1]">
              {viewMode === '3d'
                ? 'Drag to rotate 360° · Tap Mist to spray · Scales with bottle size'
                : 'High-resolution studio composition'}
            </span>
            <div className="inline-flex p-1 rounded-xl bg-white dark:bg-[#1c0910] border border-[#590d22]/12 dark:border-[#ffccd5]/12">
              <button
                type="button"
                onClick={() => setViewMode('3d')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-mono uppercase tracking-wider cursor-pointer ${
                  viewMode === '3d'
                    ? 'bg-[#590d22] text-[#fff0f3] dark:bg-[#a4133c] font-semibold'
                    : 'text-[#590d22]/75 dark:text-[#ffccd5]/75'
                }`}
              >
                <Box className="w-3 h-3" />
                <span>3D View</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('image')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-mono uppercase tracking-wider cursor-pointer ${
                  viewMode === 'image'
                    ? 'bg-[#590d22] text-[#fff0f3] dark:bg-[#a4133c] font-semibold'
                    : 'text-[#590d22]/75 dark:text-[#ffccd5]/75'
                }`}
              >
                <ImageIcon className="w-3 h-3" />
                <span>Photo</span>
              </button>
            </div>
          </div>
        </div>

        {/* Contiguous Sculptural Purchase Panel */}
        <div className="lg:col-span-6 space-y-6 rounded-[2rem] bg-white dark:bg-[#1a0910] border border-[#590d22]/10 dark:border-[#ffccd5]/10 p-6 sm:p-9 shadow-[0_14px_40px_-20px_rgba(89,13,34,0.16)]">
          <div className="space-y-3 pb-6 border-b border-[#590d22]/10 dark:border-[#ffccd5]/10">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[#a4133c] dark:text-[#ff8fa3]">
              <span className="font-semibold uppercase tracking-[0.16em]">{meta.categoryLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#590d22]/65 dark:text-[#ffccd5]/65">{meta.scentFamily}</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#590d22]/65 dark:text-[#ffccd5]/65">{meta.bestTime}</span>
            </div>

            <h1 className="font-serif text-4xl sm:text-5xl font-medium tracking-tight text-[#2b0b15] dark:text-[#fff0f3]">
              {product.name}
            </h1>
            <p className="text-sm font-medium text-[#800f2f] dark:text-[#ffb3c1]">
              {meta.tagline}
            </p>
            <div className="flex items-baseline gap-4 pt-2">
              <span className="text-3xl font-mono tabular-nums font-semibold text-[#2b0b15] dark:text-[#fff0f3]">
                Rs. {(activeSize.price * quantity).toLocaleString()}
              </span>
              <span className="text-xs font-mono uppercase tracking-wider text-[#800f2f] dark:text-[#ffb3c1]">
                {activeSize.label} Extrait de Parfum
              </span>
            </div>
          </div>

          <p className="text-sm leading-relaxed text-[#590d22]/85 dark:text-[#ffccd5]/85">
            {meta.richDescription}
          </p>

          {/* Olfactory Note Architecture */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-[#fff0f3] dark:bg-[#240b14] space-y-1">
              <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#a4133c] dark:text-[#ff8fa3]">
                Top Notes
              </p>
              <p className="font-serif text-2xl font-medium text-[#2b0b15] dark:text-[#fff0f3]">
                {product.topNotes.join(' · ')}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-[#fff0f3] dark:bg-[#240b14] space-y-1">
              <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#a4133c] dark:text-[#ff8fa3]">
                Base Notes
              </p>
              <p className="font-serif text-2xl font-medium text-[#2b0b15] dark:text-[#fff0f3]">
                {product.baseNotes.join(' · ')}
              </p>
            </div>
          </div>

          {/* Wear Profile */}
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#590d22]/80 dark:text-[#ffccd5]/80">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#a4133c] dark:text-[#ff8fa3]" />
              <span>{meta.occasion}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Droplets className="w-3.5 h-3.5 text-[#a4133c] dark:text-[#ff8fa3]" />
              <span>{meta.wearProfile}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#a4133c] dark:text-[#ff8fa3]" />
              <span>Intensity {meta.intensityLevel}/5</span>
            </span>
          </div>

          {/* Volume Selector */}
          <div className="space-y-2.5 pt-2">
            <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-[0.16em]">
              <span>Select Bottle Size</span>
              <span
                className={
                  inStock
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-red-700 dark:text-red-400'
                }
              >
                {inStock ? 'Available for Dispatch' : 'Out of Stock'}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2.5 p-1.5 rounded-2xl bg-[#fff0f3] dark:bg-[#240b14]">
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
                    className={`p-3 rounded-xl text-left transition-all cursor-pointer ${
                      selected
                        ? 'bg-[#590d22] text-[#fff0f3] dark:bg-[#a4133c] shadow-sm'
                        : 'text-[#2b0b15] dark:text-[#fff0f3] hover:bg-white/70 dark:hover:bg-[#33101d]'
                    } ${!avail ? 'opacity-50' : ''}`}
                  >
                    <div className="text-xs font-mono font-semibold">{sz.label}</div>
                    <div className="text-[11px] font-mono tabular-nums mt-0.5 opacity-85">
                      Rs. {sz.price.toLocaleString()}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quantity & Actions */}
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="inline-flex items-center justify-between sm:justify-center rounded-xl border border-[#590d22]/15 dark:border-[#ffccd5]/15 bg-[#fff7f8] dark:bg-[#240b14] h-12 px-1">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="p-3 hover:text-[#a4133c] cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="w-10 text-center text-sm font-mono tabular-nums">{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(Math.max(1, maxByStock), q + 1))}
                  aria-label="Increase quantity"
                  className="p-3 hover:text-[#a4133c] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              <MistButton
                variant="primary"
                disabled={!inStock}
                onClick={() => handleAdd(false)}
                className="flex-1 h-12 rounded-xl text-[11px] font-semibold uppercase tracking-[0.18em]"
              >
                {addedFlash ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Added to Bag</span>
                  </>
                ) : (
                  <>
                    <ShoppingBag className="w-4 h-4" />
                    <span>Add to Bag — Rs. {(activeSize.price * quantity).toLocaleString()}</span>
                  </>
                )}
              </MistButton>
            </div>

            <button
              type="button"
              disabled={!inStock}
              onClick={() => handleAdd(true)}
              className="w-full h-11 rounded-xl border border-[#590d22]/25 dark:border-[#ffccd5]/25 hover:border-[#a4133c] disabled:opacity-40 text-[11px] font-semibold uppercase tracking-[0.18em] transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Buy Now</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-[#590d22]/10 dark:border-[#ffccd5]/10 text-xs text-[#590d22]/80 dark:text-[#ffccd5]/80">
            <div className="flex items-start gap-2.5">
              <Truck className="w-4 h-4 text-[#a4133c] dark:text-[#ff8fa3] shrink-0 mt-0.5" />
              <span>
                Delivery Rs. {Number(config.shippingFeePkr || 0).toLocaleString()}. Free above Rs.{' '}
                {Number(config.freeShippingThresholdPkr || 0).toLocaleString()}.
              </span>
            </div>
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[#a4133c] dark:text-[#ff8fa3] shrink-0 mt-0.5" />
              <span>Backed by QR receipt verification and 7-day exchange care.</span>
            </div>
          </div>
        </div>
      </div>

      {/* Related Creations */}
      {related.length > 0 && (
        <section className="mt-20 space-y-8">
          <div className="space-y-1">
            <p className="text-[11px] font-mono uppercase tracking-[0.26em] text-[#a4133c] dark:text-[#ff8fa3]">
              Continue Exploring
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-medium">You May Also Like</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {related.map((p) => (
              <SculpturalProductCard
                key={p.id}
                product={p}
                onNavigate={onNavigate}
                onAddToCart={(prod, ml, qty) => onAddToCart(prod, ml, qty || 1, true)}
                onQuickView={setQuickViewProduct}
              />
            ))}
          </div>
        </section>
      )}

      {/* Mobile Sticky Purchase Bar */}
      <div className="md:hidden fixed inset-x-3 bottom-3 z-30 rounded-2xl bg-[#fffafb] dark:bg-[#19070d] border border-[#590d22]/20 dark:border-[#ffccd5]/20 px-4 py-3 shadow-2xl flex items-center justify-between gap-3">
        <div>
          <div className="text-[10px] font-mono uppercase tracking-wider text-[#800f2f] dark:text-[#ffb3c1]">
            {activeSize.label} · {product.name}
          </div>
          <div className="text-sm font-mono tabular-nums font-semibold">
            Rs. {(activeSize.price * quantity).toLocaleString()}
          </div>
        </div>
        <button
          type="button"
          disabled={!inStock}
          onClick={() => handleAdd(false)}
          className="px-5 py-2.5 rounded-xl bg-[#590d22] text-[#fff0f3] dark:bg-[#a4133c] disabled:opacity-40 text-[10px] font-semibold uppercase tracking-[0.16em] cursor-pointer inline-flex items-center gap-1.5"
        >
          <ShoppingBag className="w-3.5 h-3.5" />
          <span>Add</span>
        </button>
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
