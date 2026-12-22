import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Banknote,
  Building2,
  Compass,
  ShieldCheck,
  Sparkles,
  Truck,
  RefreshCw,
} from 'lucide-react';
import { StorefrontProduct, WebsiteConfig } from '../../types/storefront';
import { HERO_DEFAULT_SET, resolveProductImageSet } from '../../utils/productAssets';
import { MOOD_FINDER_CARDS } from '../../utils/fragranceCopy';
import { SculpturalProductCard } from './SculpturalProductCard';
import { ProductQuickViewModal } from './ProductQuickViewModal';
import { MistButton } from './MistButton';

interface StoreHomeViewProps {
  config: WebsiteConfig;
  products: StorefrontProduct[];
  isLoading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  recentlyViewedIds?: string[];
  wishlistIds?: string[];
  onToggleWishlist?: (id: string) => void;
  compareIds?: string[];
  onToggleCompare?: (id: string) => void;
  onNavigate: (path: string) => void;
  onAddToCart: (product: StorefrontProduct, ml: number, qty?: number) => void;
}

export const ProductCard = SculpturalProductCard;

const SCENT_FAMILIES = [
  {
    id: 'citrus',
    title: 'Citrus & Fresh',
    notes: 'Orange · Mandarin · Sicilian Bergamot · Lemon',
    desc: 'Crisp luminous openings designed for warm Pakistani afternoons and daily wear.',
  },
  {
    id: 'amber',
    title: 'Amber & Woody',
    notes: 'Amber Woods · Cocoa · Dry Woods · Vetiver',
    desc: 'Warm resinous heartwoods that anchor cleanly on skin into evening.',
  },
  {
    id: 'vanilla',
    title: 'Fruity & Gourmand',
    notes: 'Red Berries · Brown Sugar · Vanilla · Caramel',
    desc: 'Velvety sweet compositions with rich depth and soft sensual warmth.',
  },
  {
    id: 'spicy',
    title: 'Spiced & Leather',
    notes: 'Pink Pepper · Cinnamon · Ginger · Leather',
    desc: 'Confident, commanding extraits crafted for celebrations and after dark.',
  },
];

export const StoreHomeView: React.FC<StoreHomeViewProps> = ({
  config,
  products,
  isLoading = false,
  error = null,
  onRetry,
  recentlyViewedIds = [],
  wishlistIds = [],
  onToggleWishlist,
  compareIds = [],
  onToggleCompare,
  onNavigate,
  onAddToCart,
}) => {
  const [quickViewProduct, setQuickViewProduct] = useState<StorefrontProduct | null>(null);

  const heroAsset = useMemo(
    () => resolveProductImageSet(config.heroBannerUrl) || HERO_DEFAULT_SET,
    [config.heroBannerUrl]
  );

  const bestSellers = useMemo(() => {
    const featured = products.filter((p) => p.isFeatured);
    return (featured.length > 0 ? featured : products).slice(0, 4);
  }, [products]);

  const recentlyViewedProducts = useMemo(() => {
    if (!recentlyViewedIds.length) return [];
    return recentlyViewedIds
      .map((id) => products.find((p) => p.id === id))
      .filter((p): p is StorefrontProduct => Boolean(p))
      .slice(0, 4);
  }, [recentlyViewedIds, products]);

  return (
    <div className="w-full">
      {/* 1. Editorial Hero with One Strong Photo + Shop Perfumes CTA */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-10 pb-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          <div className="lg:col-span-6 space-y-6 order-2 lg:order-1">
            <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#b08d57] font-semibold">
              {config.heroEyebrow || 'Artisanal Perfumery · Extrait Collection'}
            </p>
            <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl font-semibold leading-[1.08] text-[#1c1114] dark:text-[#fff0f3]">
              {config.heroHeadline || 'Presence distilled into glass.'}
            </h1>
            <p className="text-base leading-relaxed text-[#1c1114]/80 dark:text-[#ffccd5]/85 max-w-xl">
              {config.heroSubheadline ||
                'Concentrated extraits bottled fresh in 18ML, 30ML, and 50ML flacons with nationwide Cash on Delivery across Pakistan.'}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <MistButton
                variant="primary"
                onClick={() => onNavigate('/shop')}
                className="min-h-[48px] px-7 rounded-xl text-xs font-semibold uppercase tracking-[0.16em]"
              >
                <span>Shop perfumes</span>
                <ArrowRight className="w-4 h-4" />
              </MistButton>
              <button
                type="button"
                onClick={() => onNavigate('/scent-finder')}
                className="min-h-[48px] px-6 rounded-xl border border-[#590d22]/25 dark:border-[#ffccd5]/25 hover:border-[#590d22] text-xs font-semibold uppercase tracking-[0.14em] text-[#590d22] dark:text-[#fff0f3] inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Compass className="w-4 h-4 text-[#b08d57]" />
                <span>Scent Finder</span>
              </button>
            </div>

            <div className="grid grid-cols-3 gap-4 pt-4 border-t border-[#590d22]/10 dark:border-[#ffccd5]/12 text-xs">
              <div>
                <p className="font-mono font-semibold text-[#590d22] dark:text-[#ffccd5]">18 · 30 · 50ML</p>
                <p className="text-[#1c1114]/65 dark:text-[#ffccd5]/65 mt-0.5">Three flacon sizes</p>
              </div>
              <div>
                <p className="font-mono font-semibold text-[#590d22] dark:text-[#ffccd5]">From Rs. 619</p>
                <p className="text-[#1c1114]/65 dark:text-[#ffccd5]/65 mt-0.5">Official house pricing</p>
              </div>
              <div>
                <p className="font-mono font-semibold text-[#590d22] dark:text-[#ffccd5]">Pakistan COD</p>
                <p className="text-[#1c1114]/65 dark:text-[#ffccd5]/65 mt-0.5">
                  Free above Rs. {Number(config.freeShippingThresholdPkr || 4000).toLocaleString()}
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 order-1 lg:order-2">
            <div className="relative rounded-2xl overflow-hidden bg-[#f9f1f3] dark:bg-[#220d14] border border-[#590d22]/10 dark:border-[#ffccd5]/12 aspect-[16/10] sm:aspect-[4/3]">
              <img
                src={heroAsset.src}
                srcSet={heroAsset.srcSet}
                sizes="(max-width: 1024px) 100vw, 50vw"
                width={heroAsset.width}
                height={heroAsset.height}
                alt="ZYROG Signature Perfume Collection"
                fetchPriority="high"
                decoding="async"
                className="w-full h-full object-cover object-center"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 2. Best Sellers */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8 border-t border-[#590d22]/10 dark:border-[#ffccd5]/10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#b08d57] font-semibold">
              House Favorites
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1c1114] dark:text-[#fff0f3]">
              Best Sellers
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/shop')}
            className="min-h-[44px] inline-flex items-center gap-2 px-5 rounded-xl border border-[#590d22]/20 dark:border-[#ffccd5]/20 text-xs font-semibold uppercase tracking-[0.14em] text-[#590d22] dark:text-[#fff0f3] hover:border-[#590d22] cursor-pointer self-start sm:self-auto"
          >
            <span>View All {products.length || 8} Perfumes</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {error ? (
          <div className="rounded-2xl p-8 text-center border border-red-300 bg-red-50 dark:bg-red-950/30 space-y-3">
            <p className="text-sm text-red-800 dark:text-red-200">{error}</p>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="min-h-[44px] px-5 rounded-xl bg-[#590d22] text-white text-xs font-semibold uppercase tracking-wider cursor-pointer inline-flex items-center gap-2"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Try Again</span>
              </button>
            )}
          </div>
        ) : isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="rounded-2xl p-3 bg-white dark:bg-[#1a0910] border border-[#590d22]/10 space-y-4 animate-pulse">
                <div className="aspect-[4/5] rounded-xl bg-[#f9f1f3] dark:bg-[#2a0f18]" />
                <div className="h-6 w-2/3 bg-[#f9f1f3] dark:bg-[#2a0f18] rounded" />
                <div className="h-4 w-full bg-[#f9f1f3] dark:bg-[#2a0f18] rounded" />
                <div className="h-11 w-full bg-[#f9f1f3] dark:bg-[#2a0f18] rounded-xl" />
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {bestSellers.map((prod, idx) => (
              <SculpturalProductCard
                key={prod.id}
                product={prod}
                priorityImage={idx < 2}
                isWishlisted={wishlistIds.includes(prod.id)}
                onToggleWishlist={onToggleWishlist}
                isCompared={compareIds.includes(prod.id)}
                onToggleCompare={onToggleCompare}
                onNavigate={onNavigate}
                onAddToCart={onAddToCart}
                onQuickView={setQuickViewProduct}
              />
            ))}
          </div>
        )}
      </section>

      {/* Recently Viewed Strip (when customer has explored products) */}
      {recentlyViewedProducts.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1c1114] dark:text-[#fff0f3]">
              Recently Viewed
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {recentlyViewedProducts.map((prod) => (
              <SculpturalProductCard
                key={`recent-${prod.id}`}
                product={prod}
                isWishlisted={wishlistIds.includes(prod.id)}
                onToggleWishlist={onToggleWishlist}
                isCompared={compareIds.includes(prod.id)}
                onToggleCompare={onToggleCompare}
                onNavigate={onNavigate}
                onAddToCart={onAddToCart}
                onQuickView={setQuickViewProduct}
              />
            ))}
          </div>
        </section>
      )}

      {/* 3. Shop by Occasion */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8 border-t border-[#590d22]/10 dark:border-[#ffccd5]/10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#b08d57] font-semibold">
              Tailored Selection
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1c1114] dark:text-[#fff0f3]">
              Shop by Occasion
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/scent-finder')}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 rounded-xl bg-[#f9f1f3] dark:bg-[#240d15] text-xs font-semibold text-[#590d22] dark:text-[#ffccd5] hover:bg-[#590d22] hover:text-white transition-colors cursor-pointer self-start sm:self-auto"
          >
            <Compass className="w-4 h-4" />
            <span>Take 4-Question Scent Finder</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {MOOD_FINDER_CARDS.map((card) => (
            <button
              key={card.id}
              type="button"
              onClick={() => onNavigate(`/shop?occasion=${encodeURIComponent(card.id)}`)}
              className="text-left p-6 rounded-2xl bg-white dark:bg-[#1a0910] border border-[#590d22]/12 dark:border-[#ffccd5]/12 hover:border-[#590d22] transition-colors cursor-pointer flex flex-col justify-between gap-4 min-h-[168px]"
            >
              <div className="space-y-2">
                <h3 className="font-serif text-2xl font-semibold text-[#1c1114] dark:text-[#fff0f3]">
                  {card.label}
                </h3>
                <p className="text-sm leading-relaxed text-[#1c1114]/75 dark:text-[#ffccd5]/80">
                  {card.subtitle}
                </p>
              </div>
              <div className="flex items-center justify-between text-xs font-mono text-[#590d22] dark:text-[#ff8fa3] pt-2 border-t border-[#590d22]/8">
                <span>{card.hint}</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 4. Scent Families */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8 border-t border-[#590d22]/10 dark:border-[#ffccd5]/10">
        <div className="space-y-1.5 max-w-xl">
          <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#b08d57] font-semibold">
            Olfactory Profiles
          </p>
          <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1c1114] dark:text-[#fff0f3]">
            Explore Scent Families
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {SCENT_FAMILIES.map((fam) => (
            <button
              key={fam.id}
              type="button"
              onClick={() => onNavigate(`/shop?note=${encodeURIComponent(fam.id)}`)}
              className="text-left p-6 rounded-2xl bg-[#f9f1f3] dark:bg-[#1e0a12] border border-[#590d22]/10 dark:border-[#ffccd5]/12 hover:border-[#590d22] transition-colors cursor-pointer flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <h3 className="font-serif text-2xl font-semibold text-[#590d22] dark:text-[#fff0f3]">
                  {fam.title}
                </h3>
                <p className="text-xs font-mono text-[#590d22]/80 dark:text-[#ffb3c1]">{fam.notes}</p>
                <p className="text-sm text-[#1c1114]/75 dark:text-[#ffccd5]/75 leading-relaxed">
                  {fam.desc}
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#590d22] dark:text-[#ff8fa3] pt-2">
                <span>Browse family</span>
                <ArrowRight className="w-4 h-4" />
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* 5. Delivery & Payment Information */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 border-t border-[#590d22]/10 dark:border-[#ffccd5]/10">
        <div className="rounded-2xl bg-[#590d22] dark:bg-[#1c0810] text-[#fff0f3] p-6 sm:p-10 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-2 max-w-xl">
              <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#d9c39e]">
                Nationwide Delivery &amp; Payment
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold">
                Delivered Fresh Across Pakistan
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/shipping')}
              className="min-h-[44px] inline-flex items-center gap-2 px-5 rounded-xl border border-[#ffccd5]/30 text-xs font-semibold uppercase tracking-[0.14em] text-[#fff0f3] hover:bg-white/10 cursor-pointer self-start md:self-auto"
            >
              <span>Shipping Details</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                Icon: Truck,
                title: 'Nationwide Shipping',
                desc: `Flat Rs. ${Number(config.shippingFeePkr || 250).toLocaleString()} delivery — complimentary on orders above Rs. ${Number(config.freeShippingThresholdPkr || 4000).toLocaleString()}.`,
              },
              {
                Icon: Banknote,
                title: 'Cash on Delivery',
                desc: config.codEnabled !== false ? 'Pay conveniently in cash when your sealed parcel arrives at your doorstep.' : 'Standard courier dispatch.',
              },
              {
                Icon: Building2,
                title: 'Direct Bank Transfer',
                desc: config.bankTransferEnabled !== false ? 'Direct Pakistani bank transfer details shared cleanly upon checkout.' : 'Pre-paid dispatch supported.',
              },
              {
                Icon: ShieldCheck,
                title: '7-Day Verified Receipt Care',
                desc: 'Every purchase carries an official order / QR receipt number for verification or unopened exchange.',
              },
            ].map(({ Icon, title, desc }) => (
              <div key={title} className="rounded-xl p-5 bg-[#470a1b] dark:bg-[#260c16] border border-[#ffccd5]/12 space-y-2">
                <Icon className="w-5 h-5 text-[#d9c39e]" />
                <h3 className="font-serif text-xl font-semibold text-white">{title}</h3>
                <p className="text-sm text-[#ffccd5]/85 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <ProductQuickViewModal
        product={quickViewProduct}
        onClose={() => setQuickViewProduct(null)}
        onNavigate={onNavigate}
        onAddToCart={onAddToCart}
      />
    </div>
  );
};
