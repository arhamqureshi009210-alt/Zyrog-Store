import React, { useMemo, useState } from 'react';
import { ArrowRight, Compass, RotateCcw } from 'lucide-react';
import { StorefrontProduct } from '../../types/storefront';
import { getEnrichedMeta } from '../../utils/fragranceCopy';
import { ProductVisual } from './ProductVisual';
import PerfumeButton from './PerfumeButton';

interface ScentFinderWidgetProps {
  products: StorefrontProduct[];
  onNavigate: (path: string) => void;
  onAddToCart: (product: StorefrontProduct, ml: number, qty?: number) => void;
  compact?: boolean;
}

const QUESTIONS = [
  {
    id: 'occasion',
    prompt: 'Where will you wear it most?',
    options: [
      { id: 'office', label: 'Daily Office & Work', tags: ['office', 'everyday', 'fresh'] },
      { id: 'evening', label: 'Dinner & Celebrations', tags: ['evening', 'romantic', 'bold'] },
      { id: 'signature', label: 'Signature Every Day', tags: ['signature', 'everyday'] },
      { id: 'comfort', label: 'Calm & Weekend', tags: ['comfort', 'unisex'] },
    ],
  },
  {
    id: 'profile',
    prompt: 'Which scent opening draws you in?',
    options: [
      { id: 'citrus', label: 'Bright Citrus', tags: ['citrus', 'fresh'] },
      { id: 'spicy', label: 'Warm Spice & Leather', tags: ['spicy', 'leather', 'bold'] },
      { id: 'sweet', label: 'Berries & Vanilla', tags: ['sweet', 'fruity', 'vanilla'] },
      { id: 'woody', label: 'Clean Woods & Amber', tags: ['woody', 'amber', 'musk'] },
    ],
  },
  {
    id: 'intensity',
    prompt: 'How strong a trail do you prefer?',
    options: [
      { id: 'balanced', label: 'Airy & Balanced', minLevel: 1, maxLevel: 4 },
      { id: 'commanding', label: 'Rich & Room-Filling', minLevel: 5, maxLevel: 5 },
    ],
  },
] as const;

export const ScentFinderWidget: React.FC<ScentFinderWidgetProps> = ({
  products,
  onNavigate,
  onAddToCart,
}) => {
  const [occasion, setOccasion] = useState<string>('signature');
  const [profile, setProfile] = useState<string>('citrus');
  const [intensity, setIntensity] = useState<string>('balanced');

  const recommendations = useMemo(() => {
    const occTags =
      QUESTIONS[0].options.find((o) => o.id === occasion)?.tags || ['signature'];
    const profTags =
      QUESTIONS[1].options.find((o) => o.id === profile)?.tags || ['citrus'];
    const intOpt =
      QUESTIONS[2].options.find((o) => o.id === intensity) || QUESTIONS[2].options[0];

    const scored = products.map((prod) => {
      const meta = getEnrichedMeta(prod);
      let score = 0;
      for (const t of occTags) {
        if (meta.moodTags.includes(t)) score += 3;
      }
      for (const t of profTags) {
        if (meta.moodTags.includes(t)) score += 3;
      }
      if (meta.intensityLevel >= intOpt.minLevel && meta.intensityLevel <= intOpt.maxLevel) {
        score += 2;
      }
      return { prod, meta, score };
    });

    return scored.sort((a, b) => b.score - a.score).slice(0, 3);
  }, [products, occasion, profile, intensity]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Questions Column */}
      <div className="lg:col-span-5 space-y-5 rounded-3xl p-6 sm:p-7 bg-[#0A373C] border border-[#E8F1EF]/15 text-[#E8F1EF]">
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-[0.16em] text-[#F2A63B]">
            <Compass className="w-4 h-4" />
            <span>Interactive Selector</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setOccasion('signature');
              setProfile('citrus');
              setIntensity('balanced');
            }}
            className="text-xs text-[#E8F1EF]/75 hover:text-[#F2A63B] inline-flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        </div>

        {/* Q1 */}
        <div className="space-y-2">
          <p className="text-sm font-semibold text-[#E8F1EF]">{QUESTIONS[0].prompt}</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {QUESTIONS[0].options.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setOccasion(opt.id)}
                className={`min-h-[44px] px-3.5 py-2 rounded-xl text-left text-xs font-semibold border transition-colors cursor-pointer ${
                  occasion === opt.id
                    ? 'bg-[#F2A63B] text-[#101819] border-[#F2A63B]'
                    : 'bg-[#062B2F] text-[#E8F1EF] border-[#E8F1EF]/18 hover:border-[#F2A63B]/60'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Q2 */}
        <div className="space-y-2">
          <p className="text-sm font-semibold text-[#E8F1EF]">{QUESTIONS[1].prompt}</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {QUESTIONS[1].options.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setProfile(opt.id)}
                className={`min-h-[44px] px-3.5 py-2 rounded-xl text-left text-xs font-semibold border transition-colors cursor-pointer ${
                  profile === opt.id
                    ? 'bg-[#F2A63B] text-[#101819] border-[#F2A63B]'
                    : 'bg-[#062B2F] text-[#E8F1EF] border-[#E8F1EF]/18 hover:border-[#F2A63B]/60'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Q3 */}
        <div className="space-y-2">
          <p className="text-sm font-semibold text-[#E8F1EF]">{QUESTIONS[2].prompt}</p>
          <div className="grid grid-cols-2 gap-2">
            {QUESTIONS[2].options.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setIntensity(opt.id)}
                className={`min-h-[44px] px-3.5 py-2 rounded-xl text-left text-xs font-semibold border transition-colors cursor-pointer ${
                  intensity === opt.id
                    ? 'bg-[#F2A63B] text-[#101819] border-[#F2A63B]'
                    : 'bg-[#062B2F] text-[#E8F1EF] border-[#E8F1EF]/18 hover:border-[#F2A63B]/60'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Live Matched Results */}
      <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-4">
        {recommendations.map(({ prod, meta }, idx) => {
          const defaultSize =
            prod.sizes.find((s) => s.ml === 30 && s.isAvailable) || prod.sizes[0];
          const inStock =
            prod.isAvailable &&
            defaultSize?.isAvailable &&
            (typeof prod.stockMl !== 'number' || prod.stockMl >= (defaultSize?.ml || 30));

          return (
            <div
              key={prod.id}
              className="group h-full rounded-3xl p-4 bg-[#F8FCFB] text-[#101819] border border-[#E8F1EF]/25 flex flex-col gap-3 shadow-lg"
            >
              <div className="space-y-3 flex-1 flex flex-col">
                <button
                  type="button"
                  onClick={() => onNavigate(`/product/${prod.slug}`)}
                  className="relative block w-full aspect-[4/5] rounded-2xl overflow-hidden bg-[#DCE8E5] cursor-pointer shrink-0"
                  aria-label={`View ${prod.name}`}
                >
                  <div className={!inStock ? 'w-full h-full opacity-75' : 'w-full h-full'}>
                    <ProductVisual product={prod} />
                  </div>
                  {!inStock && (
                    <span className="pointer-events-none absolute top-2.5 left-2.5 z-20 px-2.5 py-1 rounded-lg bg-red-700 text-white text-[11px] font-bold uppercase tracking-wider shadow-md border border-white/25">
                      Out of Stock
                    </span>
                  )}
                </button>

                <div className="space-y-1.5 flex-1 flex flex-col">
                  <div className="flex items-center justify-between text-xs font-mono text-[#0E5960] font-semibold">
                    <span>{idx === 0 ? 'Best Match' : `Match #${idx + 1}`}</span>
                    <span>{defaultSize?.label || '30ML'}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate(`/product/${prod.slug}`)}
                    className="text-left block w-full cursor-pointer"
                  >
                    <h3 className="font-serif text-lg sm:text-xl leading-tight font-bold text-[#101819] min-h-[2.6em] flex items-start line-clamp-2">
                      {prod.name}
                    </h3>
                  </button>
                  <p className="text-xs text-[#101819]/75 line-clamp-2 min-h-[2.5rem]">{meta.tagline}</p>
                </div>
              </div>

              <div className="mt-auto pt-2.5 border-t border-[#062B2F]/12 space-y-2">
                <div className="flex items-center justify-between text-sm font-mono tabular-nums font-bold text-[#101819]">
                  <span>Rs. {(defaultSize?.price || 0).toLocaleString()}</span>
                  <button
                    type="button"
                    onClick={() => onNavigate(`/product/${prod.slug}`)}
                    className="text-xs font-sans font-semibold text-[#062B2F] hover:text-[#6C5CE7] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>Notes</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="flex justify-center">
                  <PerfumeButton
                    compact
                    disabled={!inStock}
                    label={inStock ? 'Add to bag' : 'Out of Stock'}
                    onClick={() => onAddToCart(prod, defaultSize?.ml || 30, 1)}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
