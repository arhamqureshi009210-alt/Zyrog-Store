import React, { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Eye, Heart, Scale } from 'lucide-react';
import { StorefrontProduct } from '../../types/storefront';
import { getEnrichedMeta } from '../../utils/fragranceCopy';
import { ProductVisual } from './ProductVisual';
import PerfumeButton from './PerfumeButton';

interface SculpturalProductCardProps {
  product: StorefrontProduct;
  onNavigate: (path: string) => void;
  onAddToCart: (product: StorefrontProduct, ml: number, qty?: number) => void;
  onQuickView?: (product: StorefrontProduct) => void;
  isWishlisted?: boolean;
  onToggleWishlist?: (productId: string) => void;
  isCompared?: boolean;
  onToggleCompare?: (productId: string) => void;
  priorityImage?: boolean;
  enableTilt?: boolean;
  className?: string;
}

export const SculpturalProductCard: React.FC<SculpturalProductCardProps> = ({
  product,
  onNavigate,
  onAddToCart,
  onQuickView,
  isWishlisted = false,
  onToggleWishlist,
  isCompared = false,
  onToggleCompare,
  priorityImage = false,
  enableTilt = true,
  className = '',
}) => {
  const defaultSize =
    product.sizes.find((s) => s.ml === 30 && s.isAvailable) ||
    product.sizes.find((s) => s.isAvailable) ||
    product.sizes[0];
  const [selectedMl, setSelectedMl] = useState<number>(defaultSize?.ml || 30);
  const [tilt, setTilt] = useState<{ rx: number; ry: number; hovering: boolean }>({
    rx: 0,
    ry: 0,
    hovering: false,
  });
  const reduced = useReducedMotion();

  const meta = getEnrichedMeta(product);
  const activeSize =
    product.sizes.find((s) => s.ml === selectedMl) ||
    defaultSize || { ml: 30, label: '30ML', price: 0, isAvailable: true };

  const inStock =
    product.isAvailable &&
    activeSize.isAvailable &&
    (typeof product.stockMl !== 'number' || product.stockMl >= activeSize.ml);

  const allOutOfStock =
    !product.isAvailable ||
    (typeof product.stockMl === 'number' &&
      product.sizes.every((s) => !s.isAvailable || product.stockMl! < s.ml)) ||
    product.sizes.every((s) => !s.isAvailable);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!enableTilt || reduced || e.pointerType !== 'mouse') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: -py * 8,
      ry: px * 10,
      hovering: true,
    });
  };

  const resetTilt = () => setTilt({ rx: 0, ry: 0, hovering: false });

  return (
    <article
      className={`group flex flex-col h-full rounded-3xl p-4 sm:p-5 bg-[#F8FCFB] border border-[#062B2F]/12 hover:border-[#062B2F]/30 shadow-[0_8px_24px_rgba(6,43,47,0.05)] hover:shadow-[0_18px_42px_rgba(6,43,47,0.1)] transition-all duration-300 ${className}`}
    >
      {/* Interactive Tilting Photo Stage with Emerging Iris Mist */}
      <div
        onPointerMove={handlePointerMove}
        onPointerLeave={resetTilt}
        style={{ perspective: 900 }}
        className="relative w-full aspect-[4/5] rounded-2xl overflow-hidden bg-[#F5EDE2]"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-45"
          style={{
            background: `radial-gradient(circle at 50% 62%, ${product.liquidColorHex || '#F2A63B'}2e 0%, transparent 65%)`,
          }}
        />

        <motion.div
          animate={{
            rotateX: tilt.rx,
            rotateY: tilt.ry,
            scale: tilt.hovering ? 1.025 : 1,
          }}
          transition={{ type: 'spring', stiffness: 220, damping: 20, mass: 0.6 }}
          className="w-full h-full will-change-transform"
        >
          <button
            type="button"
            onClick={() => onNavigate(`/product/${product.slug}`)}
            className="block w-full h-full cursor-pointer text-left"
            aria-label={`View ${product.name}`}
          >
            <ProductVisual
              product={product}
              priority={priorityImage}
              layoutId={`product-hero-${product.id}`}
              animateSwing
              showCapSticker={false}
            />
          </button>
        </motion.div>

        {/* Emerging Iris Mist Sheen on Hover */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 zyrog-card-mist opacity-0 group-hover:opacity-100 transition-opacity duration-500"
        />

        {/* Subtle Scrim & Quick-View Trigger */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#062B2F]/45 via-[#062B2F]/12 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

        {!inStock && (
          <>
            <div className="pointer-events-none absolute inset-0 z-10 bg-[#101819]/12" />
            <span className="pointer-events-none absolute top-3 left-3 z-20 px-3 py-1 rounded-lg bg-red-700 text-white text-[11px] font-bold uppercase tracking-[0.12em] shadow-md border border-white/25">
              {allOutOfStock ? 'Out of Stock' : `${activeSize.label} Sold Out`}
            </span>
          </>
        )}

        {/* Wishlist & Compare Corner Actions */}
        <div className="absolute top-3 right-3 z-10 flex items-center gap-1.5">
          {onToggleCompare && (
            <button
              type="button"
              onClick={() => onToggleCompare(product.id)}
              aria-label={isCompared ? `Remove ${product.name} from compare` : `Compare ${product.name}`}
              title={isCompared ? 'Remove from compare' : 'Compare perfume'}
              className={`min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center border backdrop-blur-sm transition-colors cursor-pointer ${
                isCompared
                  ? 'bg-[#6C5CE7] text-white border-[#6C5CE7]'
                  : 'bg-[#E8F1EF]/90 text-[#062B2F] border-[#062B2F]/15 hover:bg-white'
              }`}
            >
              <Scale className="w-4 h-4" />
            </button>
          )}
          {onToggleWishlist && (
            <button
              type="button"
              onClick={() => onToggleWishlist(product.id)}
              aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
              className={`min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center border backdrop-blur-sm transition-colors cursor-pointer ${
                isWishlisted
                  ? 'bg-[#062B2F] text-[#F2A63B] border-[#062B2F]'
                  : 'bg-[#E8F1EF]/90 text-[#062B2F] border-[#062B2F]/15 hover:bg-white'
              }`}
            >
              <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-[#F2A63B]' : ''}`} />
            </button>
          )}
        </div>

        {onQuickView && (
          <button
            type="button"
            onClick={() => onQuickView(product)}
            className="hidden sm:inline-flex opacity-0 group-hover:opacity-100 focus:opacity-100 transition-all duration-200 absolute bottom-3 left-3 z-10 min-h-[40px] px-3.5 rounded-xl bg-[#062B2F]/92 text-[#E8F1EF] border border-[#E8F1EF]/20 text-xs font-semibold items-center gap-1.5 hover:bg-[#F2A63B] hover:text-[#101819] cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Quick View</span>
          </button>
        )}
      </div>

      {/* Card Body */}
      <div className="flex-1 flex flex-col pt-4 px-0.5 pb-0.5 gap-3">
        <div className="space-y-1.5">
          {/* Clean Unboxed Typographic Metadata */}
          <div className="flex items-center justify-between gap-2 text-xs text-[#0E5960] min-h-[1.125rem]">
            <span className="font-mono uppercase tracking-[0.12em] font-medium truncate">
              {meta.categoryLabel} · {meta.scentFamily}
            </span>
          </div>

          <button
            type="button"
            onClick={() => onNavigate(`/product/${product.slug}`)}
            className="text-left block w-full cursor-pointer"
          >
            <h3 className="font-serif text-xl sm:text-[23px] leading-tight font-bold text-[#101819] group-hover:text-[#062B2F] transition-colors min-h-[2.45em] flex items-start line-clamp-2">
              {product.name}
            </h3>
          </button>

          <p className="text-sm leading-snug text-[#101819]/75 line-clamp-2 min-h-[2.5rem]">
            {product.topNotes.join(' · ')} → {product.baseNotes.slice(0, 2).join(' · ')}
          </p>
        </div>

        {/* Size Selector + Tabular Price + Signature PerfumeButton */}
        <div className="mt-auto pt-3.5 border-t border-[#062B2F]/10 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#E8F1EF]">
              {product.sizes.map((sz) => {
                const selected = sz.ml === activeSize.ml;
                const sizeAvail =
                  product.isAvailable &&
                  sz.isAvailable &&
                  (typeof product.stockMl !== 'number' || product.stockMl >= sz.ml);
                return (
                  <button
                    key={sz.ml}
                    type="button"
                    onClick={() => setSelectedMl(sz.ml)}
                    className={`min-h-[36px] px-2 rounded-lg text-xs font-mono tabular-nums cursor-pointer transition-colors whitespace-nowrap ${
                      selected
                        ? sizeAvail
                          ? 'bg-[#062B2F] text-[#E8F1EF] font-semibold'
                          : 'bg-red-800 text-white font-semibold'
                        : sizeAvail
                        ? 'text-[#101819]/80 hover:bg-white/80'
                        : 'text-red-700/70 line-through hover:bg-white/60'
                    }`}
                  >
                    {sz.label}
                  </button>
                );
              })}
            </div>

            <div className="text-right ml-auto">
              <span className="text-xs text-[#101819]/60 block whitespace-nowrap">
                {activeSize.label} Extrait
              </span>
              <span className="text-base font-mono tabular-nums font-bold text-[#101819] whitespace-nowrap">
                Rs. {activeSize.price.toLocaleString()}
              </span>
            </div>
          </div>

          <div className="flex justify-center pt-0.5">
            <PerfumeButton
              compact
              disabled={!inStock}
              label={inStock ? 'Add to bag' : 'Out of Stock'}
              onClick={() => onAddToCart(product, activeSize.ml, 1)}
            />
          </div>
        </div>
      </div>
    </article>
  );
};
