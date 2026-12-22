import React, { useEffect, useState } from 'react';
import { X, Plus, Minus, ArrowRight, Sparkles, Clock, Droplets } from 'lucide-react';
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

  if (!product) return null;

  const meta = getEnrichedMeta(product);
  const activeSize =
    product.sizes.find((s) => s.ml === selectedMl) ||
    product.sizes[0] || { ml: 30, label: '30ML', price: 0, isAvailable: true };

  const maxStock =
    typeof product.stockMl === 'number'
      ? Math.max(0, Math.floor(product.stockMl / activeSize.ml))
      : 99;
  const inStock =
    product.isAvailable &&
    activeSize.isAvailable &&
    (typeof product.stockMl !== 'number' || product.stockMl >= activeSize.ml * quantity);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
      <div
        className="absolute inset-0 bg-[#13060a]/70 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Quick view ${product.name}`}
        className="relative z-10 w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-3xl bg-[#fff8fa] dark:bg-[#19070d] text-[#2b0b15] dark:text-[#fff0f3] border border-[#590d22]/15 dark:border-[#ffccd5]/15 shadow-2xl grid grid-cols-1 md:grid-cols-12"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close quick view"
          className="absolute top-4 right-4 z-20 p-2 rounded-xl bg-white/90 dark:bg-[#2a0f18] border border-[#590d22]/15 dark:border-[#ffccd5]/15 hover:border-[#a4133c] text-[#590d22] dark:text-[#fff0f3] cursor-pointer transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Visual */}
        <div className="md:col-span-5 p-4">
          <div className="w-full h-full min-h-[280px] md:min-h-[420px] rounded-2xl overflow-hidden bg-[#f7e3e9] dark:bg-[#230c14]">
            <ProductVisual product={product} priority />
          </div>
        </div>

        {/* Details */}
        <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[#a4133c] dark:text-[#ff8fa3]">
              <span className="font-semibold uppercase tracking-[0.14em]">{meta.categoryLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#590d22]/65 dark:text-[#ffccd5]/65">{meta.scentFamily}</span>
            </div>

            <div className="space-y-1.5">
              <h2 className="font-serif text-4xl font-medium tracking-tight">{product.name}</h2>
              <p className="text-sm font-medium text-[#800f2f] dark:text-[#ffb3c1]">
                {meta.tagline}
              </p>
            </div>

            <p className="text-xs sm:text-sm leading-relaxed text-[#590d22]/80 dark:text-[#ffccd5]/80">
              {meta.richDescription}
            </p>

            <div className="grid grid-cols-2 gap-4 py-4 border-y border-[#590d22]/10 dark:border-[#ffccd5]/10 text-xs">
              <div>
                <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#a4133c] dark:text-[#ff8fa3]">
                  Top Notes
                </p>
                <p className="mt-1 font-medium">{product.topNotes.join(' · ')}</p>
              </div>
              <div>
                <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#a4133c] dark:text-[#ff8fa3]">
                  Base Notes
                </p>
                <p className="mt-1 font-medium">{product.baseNotes.join(' · ')}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] text-[#590d22]/75 dark:text-[#ffccd5]/75">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#a4133c] dark:text-[#ff8fa3]" />
                <span>{meta.occasion}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Droplets className="w-3.5 h-3.5 text-[#a4133c] dark:text-[#ff8fa3]" />
                <span>Extrait de Parfum</span>
              </span>
            </div>
          </div>

          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2 p-1.5 rounded-2xl bg-[#fff0f3] dark:bg-[#260d15]">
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
                    className={`py-2 px-2 rounded-xl text-center transition-all cursor-pointer ${
                      selected
                        ? 'bg-[#590d22] text-[#fff0f3] dark:bg-[#a4133c] shadow-sm'
                        : 'text-[#590d22]/80 dark:text-[#ffccd5]/80 hover:bg-white/60 dark:hover:bg-[#381520]'
                    }`}
                  >
                    <div className="text-[11px] font-mono font-semibold">{sz.label}</div>
                    <div className="text-[10px] font-mono tabular-nums opacity-85">
                      Rs. {sz.price.toLocaleString()}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex items-end gap-2.5">
              <div className="inline-flex items-center h-[52px] rounded-xl border border-[#590d22]/15 dark:border-[#ffccd5]/15 bg-white dark:bg-[#220b13]">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="p-2.5 sm:p-3 hover:text-[#a4133c] cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="w-7 sm:w-8 text-center font-mono tabular-nums text-xs">{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(Math.max(1, maxStock), q + 1))}
                  aria-label="Increase quantity"
                  className="p-2.5 sm:p-3 hover:text-[#a4133c] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              <PerfumeButton
                disabled={!inStock}
                label={inStock ? `Add · Rs. ${(activeSize.price * quantity).toLocaleString()}` : 'Out of Stock'}
                ariaLabel={
                  inStock
                    ? `Add ${product.name} ${activeSize.label} to bag`
                    : `${product.name} ${activeSize.label} is out of stock`
                }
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
              className="w-full py-2.5 text-[11px] font-medium uppercase tracking-[0.18em] text-[#800f2f] dark:text-[#ffb3c1] hover:text-[#590d22] dark:hover:text-[#fff0f3] inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Inspect Full 3D Flacon &amp; Details</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
