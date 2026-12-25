import React, { useEffect, useState } from 'react';
import { X, Plus, Minus, ArrowRight, Sparkles, Clock, Droplets } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { StorefrontProduct } from '../../types/storefront';
import { getEnrichedMeta } from '../../utils/fragranceCopy';
import { ProductVisual } from './ProductVisual';
import PerfumeButton from './PerfumeButton';

interface ProductQuickViewModalProps {
  product: StorefrontProduct | null;
  onClose: () => void;
  onNavigate: (path: string) => void;
  onAddToCart: (product: StorefrontProduct, ml: number, qty?: number) => void;
}

export const ProductQuickViewModal: React.FC<ProductQuickViewModalProps> = ({
  product,
  onClose,
  onNavigate,
  onAddToCart,
}) => {
  const [selectedMl, setSelectedMl] = useState(30);
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    if (!product) return;
    const def =
      product.sizes.find((s) => s.ml === 30 && s.isAvailable) ||
      product.sizes.find((s) => s.isAvailable) ||
      product.sizes[0];
    setSelectedMl(def?.ml || 30);
    setQuantity(1);
  }, [product?.id]);

  useEffect(() => {
    if (!product) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [product, onClose]);

  const meta = product ? getEnrichedMeta(product) : null;
  const activeSize = product
    ? product.sizes.find((s) => s.ml === selectedMl) ||
      product.sizes[0] || { ml: 30, label: '30ML', price: 0, isAvailable: true }
    : { ml: 30, label: '30ML', price: 0, isAvailable: true };

  const maxStock =
    product && typeof product.stockMl === 'number'
      ? Math.max(0, Math.floor(product.stockMl / activeSize.ml))
      : 99;
  const inStock = Boolean(
    product &&
      product.isAvailable &&
      activeSize.isAvailable &&
      (typeof product.stockMl !== 'number' || product.stockMl >= activeSize.ml * quantity)
  );

  return (
    <AnimatePresence>
      {product && meta && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-[#062B2F]/70 backdrop-blur-sm"
            onClick={onClose}
            aria-hidden="true"
          />
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            role="dialog"
            aria-modal="true"
            aria-label={`Quick view ${product.name}`}
            className="relative z-10 w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-3xl bg-[#E8F1EF] text-[#101819] border border-[#062B2F]/15 shadow-2xl grid grid-cols-1 md:grid-cols-12"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close quick view"
              className="absolute top-4 right-4 z-20 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-white border border-[#062B2F]/15 hover:border-[#6C5CE7] text-[#062B2F] cursor-pointer transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="md:col-span-5 p-4">
              <div className="relative w-full h-full min-h-[260px] md:min-h-[400px] rounded-2xl overflow-hidden bg-[#F5EDE2]">
                <div
                  className={
                    !product.isAvailable ||
                    !activeSize.isAvailable ||
                    (typeof product.stockMl === 'number' && product.stockMl < activeSize.ml)
                      ? 'w-full h-full opacity-75'
                      : 'w-full h-full'
                  }
                >
                  <ProductVisual product={product} priority animateSwing showCapSticker={false} />
                </div>
                {(!product.isAvailable ||
                  !activeSize.isAvailable ||
                  (typeof product.stockMl === 'number' && product.stockMl < activeSize.ml)) && (
                  <span className="pointer-events-none absolute top-3 left-3 z-20 px-2.5 py-1 rounded-lg bg-red-700 text-white text-[11px] font-bold uppercase tracking-wider shadow-md border border-white/25">
                    Out of Stock
                  </span>
                )}
              </div>
            </div>

            <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#062B2F]">
                  <span className="font-semibold uppercase tracking-[0.14em] text-[#0E5960]">
                    {meta.categoryLabel}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{meta.scentFamily}</span>
                </div>

                <div className="space-y-1.5">
                  <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#101819]">
                    {product.name}
                  </h2>
                  <p className="text-base font-medium text-[#062B2F]">{meta.tagline}</p>
                </div>

                <p className="text-sm leading-relaxed text-[#101819]/80">{meta.richDescription}</p>

                <div className="grid grid-cols-2 gap-4 py-4 border-y border-[#062B2F]/12 text-sm">
                  <div>
                    <p className="text-xs font-mono uppercase tracking-[0.16em] text-[#0E5960]">
                      Top Notes
                    </p>
                    <p className="mt-1 font-medium text-[#101819]">
                      {product.topNotes.join(' · ')}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-mono uppercase tracking-[0.16em] text-[#0E5960]">
                      Base Notes
                    </p>
                    <p className="mt-1 font-medium text-[#101819]">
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
                    <span>Extrait de Parfum</span>
                  </span>
                </div>
              </div>

              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-2 p-1.5 rounded-2xl bg-[#DCE8E5]">
                  {product.sizes.map((sz) => {
                    const selected = sz.ml === activeSize.ml;
                    return (
                      <button
                        key={sz.ml}
                        type="button"
                        onClick={() => {
                          setSelectedMl(sz.ml);
                          setQuantity(1);
                        }}
                        className={`py-2 px-2 rounded-xl text-center transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[#062B2F] text-[#E8F1EF]'
                            : 'text-[#101819] hover:bg-white/60'
                        }`}
                      >
                        <div className="text-xs font-mono font-semibold">{sz.label}</div>
                        <div className="text-xs font-mono tabular-nums opacity-85">
                          Rs. {sz.price.toLocaleString()}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="inline-flex items-center h-[48px] rounded-xl border border-[#062B2F]/20 bg-white">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      aria-label="Decrease quantity"
                      className="min-w-[44px] min-h-[44px] flex items-center justify-center hover:text-[#6C5CE7] cursor-pointer"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="w-8 text-center font-mono tabular-nums text-sm font-semibold">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.min(Math.max(1, maxStock), q + 1))}
                      aria-label="Increase quantity"
                      className="min-w-[44px] min-h-[44px] flex items-center justify-center hover:text-[#6C5CE7] cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>

                  <PerfumeButton
                    disabled={!inStock}
                    label={inStock ? 'Add to bag' : 'Out of Stock'}
                    onClick={() => {
                      if (!inStock) return;
                      onAddToCart(product, activeSize.ml, quantity);
                      onClose();
                    }}
                  />
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onNavigate(`/product/${product.slug}`);
                  }}
                  className="w-full min-h-[44px] text-xs font-semibold uppercase tracking-[0.14em] text-[#062B2F] hover:text-[#6C5CE7] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4 text-[#6C5CE7]" />
                  <span>Open Full Product Page</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
