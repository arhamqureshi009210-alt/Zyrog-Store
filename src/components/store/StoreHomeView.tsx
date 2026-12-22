import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Banknote,
  Building2,
  ShieldCheck,
  Truck,
  RefreshCw,
} from 'lucide-react';
import { StorefrontProduct, WebsiteConfig } from '../../types/storefront';
import { ScrollStory3D } from './ScrollStory3D';
import { SculpturalProductCard } from './SculpturalProductCard';
import { ProductQuickViewModal } from './ProductQuickViewModal';
import { ScentFinderWidget } from './ScentFinderWidget';
import { LineRevealHeading } from './StoreMotion';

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
  const railRef = useRef<HTMLDivElement | null>(null);

  const showcaseProducts = useMemo(() => {
    const featured = products.filter((p) => p.isFeatured);
    const rest = products.filter((p) => !p.isFeatured);
    return [...featured, ...rest];
  }, [products]);

  const recentlyViewedProducts = useMemo(() => {
    if (!recentlyViewedIds.length) return [];
    return recentlyViewedIds
      .map((id) => products.find((p) => p.id === id))
      .filter((p): p is StorefrontProduct => Boolean(p))
      .slice(0, 4);
  }, [recentlyViewedIds, products]);

  const scrollRail = (dir: -1 | 1) => {
    const el = railRef.current;
    if (!el) return;
    el.scrollBy({
      left: dir * Math.max(300, el.clientWidth * 0.72),
      behavior: 'smooth',
    });
  };

  return (
    <div className="w-full">
      {/* 1. Interactive 3D Scroll Story (Arrival -> Top -> Heart -> Base -> Choose) */}
      <ScrollStory3D config={config} products={products} onNavigate={onNavigate} />

      {/* 2. Large Horizontal Product Showcase */}
      <section
        id="home-collection"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 space-y-8"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#0E5960] font-semibold">
              The House Lineup
            </p>
            <LineRevealHeading
              as="h2"
              lines={['Extracts crafted for', 'lasting presence.']}
              className="text-3xl sm:text-5xl font-semibold leading-[1.08] text-[#101819]"
            />
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => scrollRail(-1)}
              aria-label="Scroll showcase left"
              className="min-w-[44px] min-h-[44px] rounded-xl bg-white border border-[#062B2F]/18 hover:border-[#6C5CE7] text-[#062B2F] flex items-center justify-center cursor-pointer transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollRail(1)}
              aria-label="Scroll showcase right"
              className="min-w-[44px] min-h-[44px] rounded-xl bg-white border border-[#062B2F]/18 hover:border-[#6C5CE7] text-[#062B2F] flex items-center justify-center cursor-pointer transition-colors"
            >
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/shop')}
              className="min-h-[44px] px-5 rounded-xl bg-[#F2A63B] hover:bg-[#f5b459] text-[#101819] text-xs font-semibold uppercase tracking-[0.12em] inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              <span>View Catalog</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {error ? (
          <div className="rounded-2xl p-8 text-center border border-red-300 bg-white space-y-3">
            <p className="text-sm text-red-800">{error}</p>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="min-h-[44px] px-5 rounded-xl bg-[#F2A63B] text-[#101819] text-xs font-semibold uppercase tracking-wider cursor-pointer inline-flex items-center gap-2"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Try Again</span>
              </button>
            )}
          </div>
        ) : isLoading ? (
          <div className="flex gap-6 overflow-hidden">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="w-[82vw] sm:w-[46vw] lg:w-[31%] shrink-0 rounded-3xl p-4 bg-white border border-[#062B2F]/12 space-y-4 animate-pulse"
              >
                <div className="aspect-[4/5] rounded-2xl bg-[#DCE8E5]" />
                <div className="h-6 w-2/3 bg-[#DCE8E5] rounded" />
                <div className="h-12 w-full bg-[#DCE8E5] rounded-xl" />
              </div>
            ))}
          </div>
        ) : (
          <div
            ref={railRef}
            className="flex gap-6 overflow-x-auto snap-x snap-mandatory pb-4 no-scrollbar"
          >
            {showcaseProducts.map((prod, idx) => (
              <div
                key={prod.id}
                className="w-[84vw] sm:w-[340px] lg:w-[360px] shrink-0 snap-start"
              >
                <SculpturalProductCard
                  product={prod}
                  priorityImage={idx < 3}
                  isWishlisted={wishlistIds.includes(prod.id)}
                  onToggleWishlist={onToggleWishlist}
                  isCompared={compareIds.includes(prod.id)}
                  onToggleCompare={onToggleCompare}
                  onNavigate={onNavigate}
                  onAddToCart={onAddToCart}
                  onQuickView={setQuickViewProduct}
                />
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Recently Viewed Strip (if any) */}
      {recentlyViewedProducts.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-14 space-y-6">
          <h2 className="font-serif text-3xl font-semibold text-[#101819]">Recently Viewed</h2>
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

      {/* 3. Deep Teal Scent Finder Dark Section */}
      <section className="w-full bg-[#062B2F] text-[#E8F1EF] py-14 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#F2A63B] font-semibold">
                Scent Finder
              </p>
              <LineRevealHeading
                as="h2"
                lines={['Find your signature', 'in three choices.']}
                className="text-3xl sm:text-5xl font-semibold leading-[1.08] text-[#E8F1EF]"
              />
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/scent-finder')}
              className="min-h-[44px] px-5 rounded-xl border border-[#E8F1EF]/25 hover:border-[#F2A63B] text-xs font-semibold uppercase tracking-[0.14em] text-[#E8F1EF] inline-flex items-center gap-2 cursor-pointer self-start sm:self-auto transition-colors"
            >
              <span>Full Scent Finder</span>
              <ArrowRight className="w-4 h-4 text-[#F2A63B]" />
            </button>
          </div>

          <ScentFinderWidget
            products={products}
            onNavigate={onNavigate}
            onAddToCart={onAddToCart}
          />
        </div>
      </section>

      {/* 4. Delivery & Payment Information */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 sm:pt-20">
        <div className="rounded-3xl bg-[#F5FAF9] border border-[#062B2F]/12 p-6 sm:p-10 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-2 max-w-xl">
              <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#0E5960] font-semibold">
                Nationwide Delivery &amp; Payment
              </p>
              <LineRevealHeading
                as="h2"
                lines={['Delivered fresh across', 'all cities in Pakistan.']}
                className="text-3xl sm:text-4xl font-semibold text-[#101819]"
              />
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/shipping')}
              className="min-h-[44px] inline-flex items-center gap-2 px-5 rounded-xl bg-[#062B2F] hover:bg-[#0E5960] text-xs font-semibold uppercase tracking-[0.14em] text-[#E8F1EF] cursor-pointer self-start md:self-auto transition-colors"
            >
              <span>Shipping Details</span>
              <ArrowRight className="w-4 h-4 text-[#F2A63B]" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                Icon: Truck,
                title: 'Nationwide Shipping',
                desc: `Flat Rs. ${Number(config.shippingFeePkr || 250).toLocaleString()} delivery — complimentary on orders above Rs. ${Number(
                  config.freeShippingThresholdPkr || 4000
                ).toLocaleString()}.`,
              },
              {
                Icon: Banknote,
                title: 'Cash on Delivery',
                desc:
                  config.codEnabled !== false
                    ? 'Pay in cash when your sealed flacon arrives at your doorstep.'
                    : 'Standard courier dispatch.',
              },
              {
                Icon: Building2,
                title: 'Direct Bank Transfer',
                desc:
                  config.bankTransferEnabled !== false
                    ? 'Pakistani bank account transfer instructions shown cleanly at checkout.'
                    : 'Pre-paid dispatch supported.',
              },
              {
                Icon: ShieldCheck,
                title: '7-Day Verified QR Care',
                desc: 'Every purchase includes an official order & QR receipt number for unopened exchanges.',
              },
            ].map(({ Icon, title, desc }) => (
              <div
                key={title}
                className="rounded-2xl p-5 bg-white border border-[#062B2F]/10 space-y-2.5"
              >
                <div className="w-10 h-10 rounded-xl bg-[#E8F1EF] flex items-center justify-center">
                  <Icon className="w-5 h-5 text-[#062B2F]" />
                </div>
                <h3 className="font-serif text-xl font-semibold text-[#101819]">{title}</h3>
                <p className="text-sm text-[#101819]/75 leading-relaxed">{desc}</p>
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
