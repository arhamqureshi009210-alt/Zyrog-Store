import React from 'react';
import { ArrowLeft, Compass } from 'lucide-react';
import { StorefrontProduct } from '../../types/storefront';
import { ScentFinderWidget } from './ScentFinderWidget';
import { LineRevealHeading } from './StoreMotion';

interface ScentFinderViewProps {
  products: StorefrontProduct[];
  onNavigate: (path: string) => void;
  onAddToCart: (product: StorefrontProduct, ml: number, qty?: number) => void;
}

export const ScentFinderView: React.FC<ScentFinderViewProps> = ({
  products,
  onNavigate,
  onAddToCart,
}) => {
  return (
    <div className="w-full">
      <section className="bg-[#062B2F] text-[#E8F1EF] py-12 sm:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#F2A63B] font-semibold inline-flex items-center gap-2">
                <Compass className="w-4 h-4" />
                <span>Personalized Fragrance Match</span>
              </p>
              <LineRevealHeading
                as="h1"
                lines={['Discover Your', 'Signature Scent.']}
                className="text-4xl sm:text-5xl font-semibold leading-[1.05] text-[#E8F1EF]"
              />
              <p className="text-base text-[#E8F1EF]/80 max-w-xl">
                Choose your preferred setting, opening notes, and sillage level. Matches update live with real house stock and bottle sizes.
              </p>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('/shop')}
              className="min-h-[44px] px-5 rounded-xl border border-[#E8F1EF]/25 hover:border-[#F2A63B] text-xs font-semibold uppercase tracking-[0.14em] text-[#E8F1EF] inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              <ArrowLeft className="w-4 h-4 text-[#F2A63B]" />
              <span>Browse All</span>
            </button>
          </div>

          <ScentFinderWidget
            products={products}
            onNavigate={onNavigate}
            onAddToCart={onAddToCart}
          />
        </div>
      </section>
    </div>
  );
};
