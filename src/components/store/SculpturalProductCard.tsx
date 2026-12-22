import React, { useState } from 'react';
import { Eye, Plus, ArrowUpRight, Sparkles } from 'lucide-react';
import { StorefrontProduct } from '../../types/storefront';
import { getEnrichedMeta } from '../../utils/fragranceCopy';
import { ProductVisual } from './ProductVisual';
import { MistButton } from './MistButton';

interface SculpturalProductCardProps {
  product: StorefrontProduct;
  onNavigate: (path: string) => void;
  onAddToCart: (product: StorefrontProduct, ml: number, qty?: number) => void;
  onQuickView?: (product: StorefrontProduct) => void;
  featured?: boolean;
}

/**
 * Modern sculptural rounded fragrance card with olfactory metadata,
 * hover Quick View / Inspect actions, inline ML volume selector, and
 * tactile MistButton Add-to-Bag.
 */
export const SculpturalProductCard: React.FC<SculpturalProductCardProps> = ({
  product,
  onNavigate,
  onAddToCart,
  onQuickView,
  featured = false,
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

  const inStock =
    product.isAvailable &&
    activeSize.isAvailable &&
    (typeof product.stockMl !== 'number' || product.stockMl >= activeSize.ml);

  if (featured) {
    return (
      <article className="group grid grid-cols-1 md:grid-cols-12 rounded-3xl overflow-hidden bg-white dark:bg-[#1a0910] border border-[#590d22]/10 dark:border-[#ffccd5]/12 shadow-[0_14px_40px_-18px_rgba(89,13,34,0.18)] dark:shadow-[0_18px_46px_-20px_rgba(0,0,0,0.65)] hover:border-[#a4133c]/40 dark:hover:border-[#ff8fa3]/40 transition-all duration-300">
        {/* Visual Column */}
        <div className="md:col-span-5 relative p-3">
          <button
            type="button"
            onClick={() => onNavigate(`/product/${product.slug}`)}
            className="relative block w-full h-full min-h-[280px] md:min-h-[380px] rounded-2xl overflow-hidden cursor-pointer text-left"
            aria-label={`View ${product.name}`}
          >
            <ProductVisual product={product} />
          </button>
          {onQuickView && (
            <button
              type="button"
              onClick={() => onQuickView(product)}
              className="absolute bottom-6 right-6 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#fffafb]/95 dark:bg-[#19070d]/95 text-[#590d22] dark:text-[#fff0f3] text-[10px] font-medium uppercase tracking-[0.16em] shadow-md hover:bg-[#590d22] hover:text-[#fff0f3] dark:hover:bg-[#a4133c] transition-colors cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Quick View</span>
            </button>
          )}
        </div>

        {/* Content Column */}
        <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[#a4133c] dark:text-[#ff8fa3]">
              <span className="font-semibold uppercase tracking-[0.14em]">{meta.categoryLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#590d22]/65 dark:text-[#ffccd5]/65">{meta.scentFamily}</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#590d22]/65 dark:text-[#ffccd5]/65">{meta.bestTime}</span>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => onNavigate(`/product/${product.slug}`)}
                className="text-left block cursor-pointer"
              >
                <h3 className="font-serif text-3xl sm:text-4xl font-medium tracking-tight text-[#2b0b15] dark:text-[#fff0f3] group-hover:text-[#a4133c] dark:group-hover:text-[#ffb3c1] transition-colors">
                  {product.name}
                </h3>
              </button>
              <p className="text-sm font-medium text-[#800f2f] dark:text-[#ffb3c1]">
                {meta.tagline}
              </p>
              <p className="text-xs sm:text-sm leading-relaxed text-[#590d22]/78 dark:text-[#ffccd5]/78">
                {meta.richDescription}
              </p>
            </div>

            {/* Clean Note Architecture */}
            <div className="grid grid-cols-2 gap-4 pt-3 border-t border-[#590d22]/10 dark:border-[#ffccd5]/10 text-xs">
              <div>
                <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#a4133c] dark:text-[#ff8fa3]">
                  Opening Notes
                </p>
                <p className="mt-1 font-medium text-[#2b0b15] dark:text-[#fff0f3]">
                  {product.topNotes.join(', ')}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#a4133c] dark:text-[#ff8fa3]">
                  Base Dry-Down
                </p>
                <p className="mt-1 font-medium text-[#2b0b15] dark:text-[#fff0f3]">
                  {product.baseNotes.join(', ')}
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-3 pt-4 border-t border-[#590d22]/10 dark:border-[#ffccd5]/10">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex rounded-xl p-1 bg-[#fff0f3] dark:bg-[#2a0f18]">
                {product.sizes.map((sz) => {
                  const selected = sz.ml === activeSize.ml;
                  return (
                    <button
                      key={sz.ml}
                      type="button"
                      onClick={() => setSelectedMl(sz.ml)}
                      className={`px-3 py-1.5 rounded-lg text-[10px] font-mono tabular-nums transition-all cursor-pointer ${
                        selected
                          ? 'bg-[#590d22] text-[#fff0f3] dark:bg-[#a4133c] dark:text-[#fff0f3] font-semibold shadow-sm'
                          : 'text-[#590d22]/75 dark:text-[#ffccd5]/75 hover:text-[#590d22] dark:hover:text-[#fff0f3]'
                      }`}
                    >
                      {sz.label}
                    </button>
                  );
                })}
              </div>

              <span className="text-xl font-mono tabular-nums font-semibold text-[#2b0b15] dark:text-[#fff0f3]">
                Rs. {activeSize.price.toLocaleString()}
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              <MistButton
                variant="primary"
                disabled={!inStock}
                onClick={() => onAddToCart(product, activeSize.ml, 1)}
                className="flex-1 rounded-xl py-3 text-[11px] font-semibold uppercase tracking-[0.18em]"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{inStock ? 'Add to Bag' : 'Sold Out'}</span>
              </MistButton>
              <button
                type="button"
                onClick={() => onNavigate(`/product/${product.slug}`)}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl border border-[#590d22]/20 dark:border-[#ffccd5]/20 text-[11px] font-medium uppercase tracking-[0.16em] text-[#590d22] dark:text-[#fff0f3] hover:border-[#a4133c] dark:hover:border-[#ff8fa3] transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Explore 3D</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className="group flex flex-col h-full rounded-3xl p-2.5 bg-white dark:bg-[#1a0910] border border-[#590d22]/10 dark:border-[#ffccd5]/10 shadow-[0_10px_30px_-18px_rgba(89,13,34,0.16)] dark:shadow-[0_14px_36px_-20px_rgba(0,0,0,0.65)] hover:border-[#a4133c]/40 dark:hover:border-[#ff8fa3]/40 hover:-translate-y-1 transition-all duration-300">
      {/* Curved Visual Window */}
      <div className="relative w-full aspect-[4/5] rounded-2xl overflow-hidden bg-[#f9e7ec] dark:bg-[#230c14]">
        <button
          type="button"
          onClick={() => onNavigate(`/product/${product.slug}`)}
          className="block w-full h-full cursor-pointer text-left"
          aria-label={`View ${product.name}`}
        >
          <ProductVisual product={product} />
        </button>

        {/* Subtle Hover Quick Actions */}
        <div className="pointer-events-none opacity-0 group-hover:opacity-100 translate-y-2 group-hover:translate-y-0 transition-all duration-200 absolute inset-x-3 bottom-3 flex items-center justify-between gap-2">
          {onQuickView && (
            <button
              type="button"
              onClick={() => onQuickView(product)}
              className="pointer-events-auto flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#fffafb]/95 dark:bg-[#19070d]/95 text-[#590d22] dark:text-[#fff0f3] text-[10px] font-semibold uppercase tracking-[0.14em] shadow-sm hover:bg-[#590d22] hover:text-[#fff0f3] dark:hover:bg-[#a4133c] transition-colors cursor-pointer"
            >
              <Eye className="w-3 h-3" />
              <span>Quick View</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate(`/product/${product.slug}`)}
            className="pointer-events-auto inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-[#590d22]/92 dark:bg-[#a4133c]/95 text-[#fff0f3] text-[10px] font-semibold uppercase tracking-[0.14em] shadow-sm hover:bg-[#800f2f] dark:hover:bg-[#c9184a] transition-colors cursor-pointer"
            aria-label={`Inspect ${product.name} in 3D`}
          >
            <Sparkles className="w-3 h-3" />
            <span>3D</span>
          </button>
        </div>
      </div>

      {/* Editorial Body */}
      <div className="flex-1 flex flex-col px-2.5 pt-4 pb-2 gap-3">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-[11px] text-[#a4133c] dark:text-[#ff8fa3]">
            <span className="font-medium">{meta.scentFamily}</span>
            <span className="text-[#590d22]/55 dark:text-[#ffccd5]/55">
              {inStock ? meta.bestTime : 'Sold Out'}
            </span>
          </div>

          <button
            type="button"
            onClick={() => onNavigate(`/product/${product.slug}`)}
            className="text-left block w-full cursor-pointer"
          >
            <h3 className="font-serif text-[1.6rem] leading-tight font-medium text-[#2b0b15] dark:text-[#fff0f3] group-hover:text-[#a4133c] dark:group-hover:text-[#ffb3c1] transition-colors">
              {product.name}
            </h3>
          </button>

          <p className="text-xs leading-relaxed text-[#590d22]/75 dark:text-[#ffccd5]/72 line-clamp-2">
            {meta.tagline}
          </p>

          <p className="text-[11px] text-[#800f2f]/80 dark:text-[#ffb3c1]/80 line-clamp-1 pt-0.5">
            {product.topNotes.join(' · ')} → {product.baseNotes.slice(0, 2).join(' · ')}
          </p>
        </div>

        {/* Size Switcher + Price & CTA */}
        <div className="mt-auto pt-2 space-y-2.5">
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#fff0f3] dark:bg-[#260d15]">
            {product.sizes.map((sz) => {
              const selected = sz.ml === activeSize.ml;
              return (
                <button
                  key={sz.ml}
                  type="button"
                  onClick={() => setSelectedMl(sz.ml)}
                  className={`py-1.5 rounded-lg text-[10px] font-mono tabular-nums transition-all cursor-pointer ${
                    selected
                      ? 'bg-[#590d22] text-[#fff0f3] dark:bg-[#a4133c] dark:text-[#fff0f3] font-semibold shadow-sm'
                      : 'text-[#590d22]/75 dark:text-[#ffccd5]/75 hover:text-[#590d22] dark:hover:text-[#fff0f3]'
                  }`}
                >
                  {sz.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2 pt-0.5">
            <div>
              <span className="text-base font-mono tabular-nums font-semibold text-[#2b0b15] dark:text-[#fff0f3]">
                Rs. {activeSize.price.toLocaleString()}
              </span>
            </div>
            <MistButton
              variant="primary"
              disabled={!inStock}
              onClick={() => onAddToCart(product, activeSize.ml, 1)}
              className="rounded-xl px-3.5 py-2 text-[10px] font-semibold uppercase tracking-[0.16em]"
            >
              <Plus className="w-3 h-3" />
              <span>Add</span>
            </MistButton>
          </div>
        </div>
      </div>
    </article>
  );
};
