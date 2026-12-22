import React, { useState } from 'react';
import { Eye, Plus, ArrowUpRight, Heart, Scale } from 'lucide-react';
import { StorefrontProduct } from '../../types/storefront';
import { getEnrichedMeta } from '../../utils/fragranceCopy';
import { ProductVisual } from './ProductVisual';
import { MistButton } from './MistButton';

interface SculpturalProductCardProps {
  product: StorefrontProduct;
  onNavigate: (path: string) => void;
  onAddToCart: (product: StorefrontProduct, ml: number, qty?: number) => void;
  onQuickView?: (product: StorefrontProduct) => void;
  isWishlisted?: boolean;
  onToggleWishlist?: (productId: string) => void;
  isCompared?: boolean;
  onToggleCompare?: (productId: string) => void;
  featured?: boolean;
  priorityImage?: boolean;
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
  featured = false,
  priorityImage = false,
}) => {
  const defaultSize =
    product.sizes.find((s) => s.ml === 30 && s.isAvailable) ||
    product.sizes.find((s) => s.isAvailable) ||
    product.sizes[0];
  const [selectedMl, setSelectedMl] = useState<number>(defaultSize?.ml || 30);

  const meta = getEnrichedMeta(product);
  const activeSize =
    product.sizes.find((s) => s.ml === selectedMl) ||
    defaultSize || { ml: 30, label: '30ML', price: 0, isAvailable: true };

  const minStartingPrice = product.sizes.length
    ? Math.min(...product.sizes.map((s) => s.price))
    : activeSize.price;

  const inStock =
    product.isAvailable &&
    activeSize.isAvailable &&
    (typeof product.stockMl !== 'number' || product.stockMl >= activeSize.ml);

  if (featured) {
    return (
      <article className="group grid grid-cols-1 md:grid-cols-12 rounded-2xl overflow-hidden bg-white dark:bg-[#1a0910] border border-[#590d22]/12 dark:border-[#ffccd5]/12 shadow-sm hover:border-[#590d22]/35 transition-colors">
        <div className="md:col-span-5 relative p-3">
          <button
            type="button"
            onClick={() => onNavigate(`/product/${product.slug}`)}
            className="relative block w-full h-full min-h-[260px] md:min-h-[360px] rounded-xl overflow-hidden cursor-pointer text-left"
            aria-label={`View ${product.name}`}
          >
            <ProductVisual product={product} priority={priorityImage} />
          </button>
          {onQuickView && (
            <button
              type="button"
              onClick={() => onQuickView(product)}
              className="absolute bottom-6 right-6 min-h-[44px] inline-flex items-center gap-1.5 px-4 rounded-xl bg-[#fffbfa]/95 dark:bg-[#19070d]/95 text-[#590d22] dark:text-[#fff0f3] text-xs font-semibold shadow-sm hover:bg-[#590d22] hover:text-white transition-colors cursor-pointer"
            >
              <Eye className="w-4 h-4" />
              <span>Quick View</span>
            </button>
          )}
        </div>

        <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#590d22] dark:text-[#ffccd5]">
              <span className="font-mono uppercase tracking-[0.14em] text-[#b08d57] font-semibold">
                {meta.categoryLabel} · {meta.scentFamily}
              </span>
              <div className="flex items-center gap-1.5">
                {onToggleWishlist && (
                  <button
                    type="button"
                    onClick={() => onToggleWishlist(product.id)}
                    aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
                    className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl border border-[#590d22]/15 dark:border-[#ffccd5]/20 hover:border-[#590d22] cursor-pointer"
                  >
                    <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-[#590d22] text-[#590d22] dark:fill-[#ff8fa3] dark:text-[#ff8fa3]' : ''}`} />
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => onNavigate(`/product/${product.slug}`)}
                className="text-left block cursor-pointer"
              >
                <h3 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1c1114] dark:text-[#fff0f3] group-hover:text-[#590d22] dark:group-hover:text-[#ffb3c1] transition-colors">
                  {product.name}
                </h3>
              </button>
              <p className="text-base text-[#590d22] dark:text-[#ffb3c1] font-medium">{meta.tagline}</p>
              <p className="text-sm leading-relaxed text-[#1c1114]/80 dark:text-[#ffccd5]/80">
                {meta.richDescription}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4 pt-3 border-t border-[#590d22]/10 dark:border-[#ffccd5]/10 text-sm">
              <div>
                <p className="text-xs font-mono uppercase tracking-wider text-[#590d22]/75 dark:text-[#ff8fa3]">
                  Top Notes
                </p>
                <p className="mt-1 font-medium text-[#1c1114] dark:text-[#fff0f3]">
                  {product.topNotes.join(', ')}
                </p>
              </div>
              <div>
                <p className="text-xs font-mono uppercase tracking-wider text-[#590d22]/75 dark:text-[#ff8fa3]">
                  Base Notes
                </p>
                <p className="mt-1 font-medium text-[#1c1114] dark:text-[#fff0f3]">
                  {product.baseNotes.join(', ')}
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-3 pt-4 border-t border-[#590d22]/10 dark:border-[#ffccd5]/10">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex rounded-xl p-1 bg-[#f9f1f3] dark:bg-[#2a0f18]">
                {product.sizes.map((sz) => {
                  const selected = sz.ml === activeSize.ml;
                  return (
                    <button
                      key={sz.ml}
                      type="button"
                      onClick={() => setSelectedMl(sz.ml)}
                      className={`min-h-[36px] px-3 rounded-lg text-xs font-mono tabular-nums cursor-pointer ${
                        selected
                          ? 'bg-[#590d22] text-white font-semibold'
                          : 'text-[#590d22] dark:text-[#ffccd5]'
                      }`}
                    >
                      {sz.label}
                    </button>
                  );
                })}
              </div>

              <span className="text-xl font-mono tabular-nums font-semibold text-[#1c1114] dark:text-[#fff0f3]">
                Rs. {activeSize.price.toLocaleString()}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <MistButton
                variant="primary"
                disabled={!inStock}
                onClick={() => onAddToCart(product, activeSize.ml, 1)}
                className="flex-1 min-h-[44px] rounded-xl text-xs font-semibold uppercase tracking-[0.14em]"
              >
                <Plus className="w-4 h-4" />
                <span>{inStock ? 'Add to Bag' : 'Out of Stock'}</span>
              </MistButton>
              <button
                type="button"
                onClick={() => onNavigate(`/product/${product.slug}`)}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 rounded-xl border border-[#590d22]/25 dark:border-[#ffccd5]/25 text-xs font-semibold uppercase tracking-[0.14em] text-[#590d22] dark:text-[#fff0f3] hover:border-[#590d22] cursor-pointer"
              >
                <span>Details</span>
                <ArrowUpRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className="group flex flex-col h-full rounded-2xl p-3 bg-white dark:bg-[#1a0910] border border-[#590d22]/10 dark:border-[#ffccd5]/12 shadow-xs hover:border-[#590d22]/35 transition-colors">
      {/* 4:5 Image Container */}
      <div className="relative w-full aspect-[4/5] rounded-xl overflow-hidden bg-[#f9f1f3] dark:bg-[#230c14]">
        <button
          type="button"
          onClick={() => onNavigate(`/product/${product.slug}`)}
          className="block w-full h-full cursor-pointer text-left"
          aria-label={`View ${product.name}`}
        >
          <ProductVisual product={product} priority={priorityImage} />
        </button>

        {/* Wishlist & Compare Corner Buttons (44px accessible targets on desktop/touch) */}
        <div className="absolute top-2 right-2 flex items-center gap-1.5">
          {onToggleCompare && (
            <button
              type="button"
              onClick={() => onToggleCompare(product.id)}
              aria-label={isCompared ? `Remove ${product.name} from compare` : `Compare ${product.name}`}
              title={isCompared ? 'Remove from compare' : 'Compare perfume'}
              className={`min-w-[36px] min-h-[36px] px-2 rounded-lg text-xs font-medium flex items-center justify-center transition-colors cursor-pointer ${
                isCompared
                  ? 'bg-[#590d22] text-white'
                  : 'bg-[#fffbfa]/90 dark:bg-[#19070d]/90 text-[#590d22] dark:text-[#ffccd5] hover:bg-white'
              }`}
            >
              <Scale className="w-3.5 h-3.5" />
            </button>
          )}
          {onToggleWishlist && (
            <button
              type="button"
              onClick={() => onToggleWishlist(product.id)}
              aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
              className="min-w-[36px] min-h-[36px] rounded-lg bg-[#fffbfa]/90 dark:bg-[#19070d]/90 text-[#590d22] dark:text-[#ffccd5] flex items-center justify-center hover:bg-white cursor-pointer"
            >
              <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-[#590d22] dark:fill-[#ff8fa3]' : ''}`} />
            </button>
          )}
        </div>

        {onQuickView && (
          <button
            type="button"
            onClick={() => onQuickView(product)}
            className="hidden sm:inline-flex opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity absolute bottom-2.5 right-2.5 min-h-[36px] px-3 rounded-lg bg-[#fffbfa]/95 dark:bg-[#19070d]/95 text-[#590d22] dark:text-[#fff0f3] text-xs font-semibold items-center gap-1.5 shadow-sm cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Quick View</span>
          </button>
        )}
      </div>

      {/* Equal-Height Content Body */}
      <div className="flex-1 flex flex-col pt-4 px-1 pb-1 gap-2.5">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-xs text-[#590d22]/80 dark:text-[#ff8fa3]">
            <span className="font-medium">{meta.scentFamily}</span>
            {!inStock && <span className="text-red-700 dark:text-red-400 font-medium">Out of Stock</span>}
          </div>

          <button
            type="button"
            onClick={() => onNavigate(`/product/${product.slug}`)}
            className="text-left block w-full cursor-pointer"
          >
            <h3 className="font-serif text-2xl leading-snug font-semibold text-[#1c1114] dark:text-[#fff0f3] group-hover:text-[#590d22] dark:group-hover:text-[#ffb3c1] transition-colors">
              {product.name}
            </h3>
          </button>

          <p className="text-xs leading-relaxed text-[#1c1114]/75 dark:text-[#ffccd5]/80 line-clamp-2">
            {product.topNotes.join(' · ')} → {product.baseNotes.slice(0, 2).join(' · ')}
          </p>
        </div>

        {/* Bottom-Aligned Size Switcher + Starting Price + Add CTA */}
        <div className="mt-auto pt-3 space-y-2.5">
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#f9f1f3] dark:bg-[#260d15]">
            {product.sizes.map((sz) => {
              const selected = sz.ml === activeSize.ml;
              return (
                <button
                  key={sz.ml}
                  type="button"
                  onClick={() => setSelectedMl(sz.ml)}
                  className={`min-h-[36px] rounded-lg text-xs font-mono tabular-nums cursor-pointer ${
                    selected
                      ? 'bg-[#590d22] text-white font-semibold'
                      : 'text-[#590d22] dark:text-[#ffccd5]'
                  }`}
                >
                  {sz.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="text-xs text-[#1c1114]/65 dark:text-[#ffccd5]/65 block">
                {activeSize.ml === 18 ? 'From' : activeSize.label}
              </span>
              <span className="text-base font-mono tabular-nums font-semibold text-[#1c1114] dark:text-[#fff0f3]">
                Rs. {activeSize.price.toLocaleString()}
              </span>
              {activeSize.ml !== 18 && minStartingPrice < activeSize.price && (
                <span className="sr-only">From Rs. {minStartingPrice.toLocaleString()}</span>
              )}
            </div>
            <MistButton
              variant="primary"
              disabled={!inStock}
              onClick={() => onAddToCart(product, activeSize.ml, 1)}
              className="min-h-[44px] rounded-xl px-4 text-xs font-semibold uppercase tracking-[0.12em]"
            >
              <Plus className="w-4 h-4" />
              <span>{inStock ? 'Add' : 'Waitlist'}</span>
            </MistButton>
          </div>
        </div>
      </div>
    </article>
  );
};
