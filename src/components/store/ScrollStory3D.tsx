import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowRight, Wind, Sparkles, Compass } from 'lucide-react';
import { StorefrontProduct, WebsiteConfig } from '../../types/storefront';
import { HERO_DEFAULT_SET, resolveProductImageSet } from '../../utils/productAssets';
import { getEnrichedMeta } from '../../utils/fragranceCopy';
import { shouldUseStillFallback } from './LazyBottle3D';
import { LineRevealHeading } from './StoreMotion';
import { ProductVisual } from './ProductVisual';

const ScrollStoryCanvasLazy = lazy(() =>
  import('./ScrollStoryCanvas').then((m) => ({ default: m.ScrollStoryCanvas }))
);

interface ScrollStory3DProps {
  config: WebsiteConfig;
  products: StorefrontProduct[];
  onNavigate: (path: string) => void;
}

interface StoryChapterMeta {
  index: number;
  label: string;
  title: string;
  getNoteCopy: (p: StorefrontProduct) => { heading: string; list: string[] };
}

const CHAPTERS: StoryChapterMeta[] = [
  {
    index: 0,
    label: '01 · Arrival',
    title: 'Distilled into Glass',
    getNoteCopy: (p) => ({
      heading: getEnrichedMeta(p).scentFamily,
      list: [p.category, '18 · 30 · 50ML Extrait'],
    }),
  },
  {
    index: 1,
    label: '02 · Top Notes',
    title: 'Sunlit Saffron Opening',
    getNoteCopy: (p) => ({
      heading: 'Opening Volatility',
      list: p.topNotes,
    }),
  },
  {
    index: 2,
    label: '03 · Heart Notes',
    title: 'Immersion in Accord',
    getNoteCopy: (p) => ({
      heading: 'Core Character',
      list: p.heartNotes && p.heartNotes.length > 0 ? p.heartNotes : [getEnrichedMeta(p).scentFamily, getEnrichedMeta(p).occasion],
    }),
  },
  {
    index: 3,
    label: '04 · Base Notes',
    title: 'Warm Woods & Shadow',
    getNoteCopy: (p) => ({
      heading: 'Lasting Sillage',
      list: p.baseNotes,
    }),
  },
  {
    index: 4,
    label: '05 · Choose',
    title: 'Lift the Cap & Mist',
    getNoteCopy: (p) => ({
      heading: 'Signature Trail',
      list: [...p.topNotes.slice(0, 2), ...p.baseNotes.slice(0, 2)],
    }),
  },
];

function getChapterIndex(progress: number): number {
  if (progress < 0.2) return 0;
  if (progress < 0.42) return 1;
  if (progress < 0.65) return 2;
  if (progress < 0.84) return 3;
  return 4;
}

export const ScrollStory3D: React.FC<ScrollStory3DProps> = ({
  config,
  products,
  onNavigate,
}) => {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [sprayNonce, setSprayNonce] = useState(0);
  const [stillFallback, setStillFallback] = useState<boolean>(() => shouldUseStillFallback());
  const [webglFailed, setWebglFailed] = useState(false);

  const storyProducts = useMemo(() => products.slice(0, 5), [products]);

  const activeProduct: StorefrontProduct = useMemo(() => {
    const chosen = storyProducts.find((p) => p.id === selectedProductId);
    if (chosen) return chosen;
    const featured = storyProducts.find((p) => p.id === config.heroFeaturedProductId);
    return (
      featured ||
      storyProducts[0] || {
        id: 'prod-infinity',
        slug: 'infinity',
        fragranceId: 'frag-infinity',
        name: 'INFINITY',
        category: 'Signature Perfume',
        collectionType: 'signature',
        description: 'Citrus radiant extrait anchored in amber woods and cocoa.',
        topNotes: ['Orange', 'Mandarin', 'Lemon'],
        baseNotes: ['Amber', 'Woods', 'Cocoa'],
        bottleAccentHex: '#F2A63B',
        liquidColorHex: '#F2A63B',
        capFinish: 'gold',
        sizes: [
          { ml: 18, label: '18ML', price: 619, isAvailable: true },
          { ml: 30, label: '30ML', price: 1129, isAvailable: true },
          { ml: 50, label: '50ML', price: 1829, isAvailable: true },
        ],
        isAvailable: true,
        isFeatured: true,
        sortOrder: 1,
      }
    );
  }, [storyProducts, selectedProductId, config.heroFeaturedProductId]);

  const heroAsset = useMemo(
    () => resolveProductImageSet(config.heroBannerUrl) || HERO_DEFAULT_SET,
    [config.heroBannerUrl]
  );

  useEffect(() => {
    setStillFallback(shouldUseStillFallback());
  }, []);

  // Native non-hijacking scroll listener mapped strictly inside section height
  useEffect(() => {
    const updateProgress = () => {
      const el = wrapperRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const scrollable = Math.max(1, el.offsetHeight - window.innerHeight);
      const raw = -rect.top / scrollable;
      setScrollProgress(Math.max(0, Math.min(1, raw)));
    };

    updateProgress();
    window.addEventListener('scroll', updateProgress, { passive: true });
    window.addEventListener('resize', updateProgress, { passive: true });
    return () => {
      window.removeEventListener('scroll', updateProgress);
      window.removeEventListener('resize', updateProgress);
    };
  }, []);

  const handleSkipStory = () => {
    const target = document.getElementById('home-collection');
    if (target) {
      target.scrollIntoView({ behavior: stillFallback ? 'auto' : 'smooth', block: 'start' });
    } else {
      onNavigate('/shop');
    }
  };

  const chapterIdx = getChapterIndex(scrollProgress);
  const chapter = CHAPTERS[chapterIdx];
  const chapterNotes = chapter.getNoteCopy(activeProduct);
  const useStaticHero = stillFallback || webglFailed;

  // Still fallback hero for reduced-motion, save-data, or non-WebGL browsers
  if (useStaticHero) {
    return (
      <section className="relative bg-[#062B2F] text-[#E8F1EF] overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-6">
            <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#F2A63B] font-semibold">
              {config.heroEyebrow || 'Artisanal Perfumery · Extrait Collection'}
            </p>
            <LineRevealHeading
              as="h1"
              lines={
                (config.heroHeadline || 'Presence distilled into glass.')
                  .split(/\s+(?=\S+$)/)
                  .slice(0, 2)
              }
              className="text-4xl sm:text-5xl lg:text-6xl font-semibold leading-[1.06] text-[#E8F1EF]"
            />
            <p className="text-base leading-relaxed text-[#E8F1EF]/85 max-w-xl">
              {config.heroSubheadline ||
                'Concentrated extraits bottled fresh in 18ML, 30ML, and 50ML flacons with nationwide Cash on Delivery across Pakistan.'}
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('/shop')}
                className="min-h-[48px] px-7 rounded-xl bg-[#F2A63B] hover:bg-[#f5b459] text-[#101819] text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <span>Shop perfumes</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/scent-finder')}
                className="min-h-[48px] px-5 rounded-xl border border-[#E8F1EF]/30 text-[#E8F1EF] hover:border-[#F2A63B] text-sm font-medium inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Compass className="w-4 h-4 text-[#F2A63B]" />
                <span>Scent Finder</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative rounded-2xl overflow-hidden border border-[#E8F1EF]/15 bg-[#0A373C] aspect-[4/3]">
              <img
                src={heroAsset.src}
                srcSet={heroAsset.srcSet}
                sizes="(max-width: 1024px) 100vw, 50vw"
                width={heroAsset.width}
                height={heroAsset.height}
                alt={`${activeProduct.name} studio bottle`}
                fetchPriority="high"
                decoding="async"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      ref={wrapperRef}
      aria-label="Interactive 3D Fragrance Story"
      className="relative w-full min-h-[340vh] bg-[#062B2F] text-[#E8F1EF]"
    >
      {/* Sticky full-viewport stage — normal browser scroll drives scrollProgress smoothly forward/backward */}
      <div className="sticky top-0 h-[100svh] w-full overflow-hidden">
        {/* Background radial Iris / Saffron ambient atmosphere */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              chapterIdx === 1
                ? 'radial-gradient(circle at 58% 45%, rgba(242,166,59,0.2), rgba(6,43,47,0) 62%)'
                : chapterIdx === 4
                ? 'radial-gradient(circle at 58% 42%, rgba(108,92,231,0.26), rgba(6,43,47,0) 64%)'
                : 'radial-gradient(circle at 58% 50%, rgba(14,89,96,0.42), rgba(6,43,47,0) 64%)',
          }}
        />

        {/* Lazy-loaded Three.js Canvas (positioned full-screen so bottle remains uninterrupted) */}
        <div className="absolute inset-0">
          <Suspense
            fallback={
              <div className="w-full h-full flex items-center justify-center bg-[#062B2F]">
                <div className="w-44 h-56 opacity-75">
                  <ProductVisual product={activeProduct} priority />
                </div>
              </div>
            }
          >
            <ScrollStoryCanvasLazy
              product={activeProduct}
              scrollProgress={scrollProgress}
              sprayNonce={sprayNonce}
              onWebglFailed={() => setWebglFailed(true)}
            />
          </Suspense>
        </div>

        {/* Non-blocking Edge HUD Overlay */}
        <div className="pointer-events-none relative z-10 h-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8 flex flex-col justify-between">
          {/* Top Bar: Chapter indicator + Skip story */}
          <div className="flex items-center justify-between gap-3">
            <div className="pointer-events-auto inline-flex items-center gap-3 rounded-xl bg-[#062B2F]/80 backdrop-blur-md border border-[#E8F1EF]/15 px-3.5 py-2">
              <span className="text-xs font-mono uppercase tracking-[0.16em] text-[#F2A63B] font-semibold">
                {chapter.label}
              </span>
              <span aria-hidden="true" className="text-[#E8F1EF]/35">
                ·
              </span>
              <span className="text-xs font-medium text-[#E8F1EF] hidden sm:inline">
                {chapter.title}
              </span>
            </div>

            <button
              type="button"
              onClick={handleSkipStory}
              className="pointer-events-auto min-h-[44px] px-4 rounded-xl bg-[#062B2F]/80 backdrop-blur-md border border-[#E8F1EF]/20 hover:border-[#F2A63B] text-xs font-semibold text-[#E8F1EF] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>Skip story</span>
              <ArrowDown className="w-3.5 h-3.5 text-[#F2A63B]" />
            </button>
          </div>

          {/* Center-Left Editorial Headline & Chapter Notes */}
          <div className="grid grid-cols-1 lg:grid-cols-12 items-end lg:items-center gap-6 my-auto">
            <div className="lg:col-span-5 space-y-4 pointer-events-auto bg-[#062B2F]/72 backdrop-blur-md sm:bg-transparent sm:backdrop-blur-none p-4 sm:p-0 rounded-2xl border border-[#E8F1EF]/10 sm:border-0">
              {chapterIdx === 0 ? (
                <>
                  <p className="text-xs font-mono uppercase tracking-[0.18em] text-[#F2A63B] font-semibold">
                    {config.heroEyebrow || 'Artisanal Perfumery · Extrait Collection'}
                  </p>
                  <LineRevealHeading
                    as="h1"
                    lines={['Presence distilled', 'into glass.']}
                    className="text-3xl sm:text-5xl lg:text-6xl font-semibold leading-[1.05] text-[#E8F1EF]"
                  />
                  <p className="text-base leading-relaxed text-[#E8F1EF]/85 max-w-md hidden sm:block">
                    {config.heroSubheadline ||
                      'Concentrated extraits bottled fresh in 18ML, 30ML, and 50ML flacons across Pakistan.'}
                  </p>
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => onNavigate('/shop')}
                      className="min-h-[48px] px-7 rounded-xl bg-[#F2A63B] hover:bg-[#f5b459] text-[#101819] text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
                    >
                      <span>Shop perfumes</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={handleSkipStory}
                      className="min-h-[48px] px-5 rounded-xl border border-[#E8F1EF]/30 text-[#E8F1EF] hover:border-[#F2A63B] text-sm font-medium inline-flex items-center gap-2 transition-colors cursor-pointer"
                    >
                      <span>Explore Lineup</span>
                    </button>
                  </div>
                </>
              ) : (
                <div className="space-y-3">
                  <p className="text-xs font-mono uppercase tracking-[0.18em] text-[#F2A63B] font-semibold">
                    {activeProduct.name} · {chapterNotes.heading}
                  </p>
                  <h2 className="font-serif text-3xl sm:text-5xl font-semibold leading-[1.08] text-[#E8F1EF]">
                    {chapter.title}
                  </h2>
                  <p className="text-sm sm:text-base text-[#E8F1EF]/85 max-w-md">
                    {getEnrichedMeta(activeProduct).wearProfile}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {chapterNotes.list.map((note) => (
                      <span
                        key={note}
                        className="px-3 py-1.5 rounded-lg bg-[#0E5960]/85 border border-[#E8F1EF]/18 text-xs font-mono text-[#E8F1EF]"
                      >
                        {note}
                      </span>
                    ))}
                  </div>
                  {chapterIdx === 4 && (
                    <div className="flex flex-wrap items-center gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => setSprayNonce((n) => n + 1)}
                        className="min-h-[44px] px-5 rounded-xl bg-[#6C5CE7] hover:bg-[#7d6ff0] text-white text-xs font-semibold uppercase tracking-[0.12em] inline-flex items-center gap-2 transition-colors cursor-pointer"
                      >
                        <Wind className="w-4 h-4" />
                        <span>Spray Mist</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigate(`/product/${activeProduct.slug}`)}
                        className="min-h-[44px] px-5 rounded-xl bg-[#F2A63B] hover:bg-[#f5b459] text-[#101819] text-xs font-semibold uppercase tracking-[0.12em] inline-flex items-center gap-2 transition-colors cursor-pointer"
                      >
                        <span>Choose {activeProduct.name}</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Bottom Bar: Interactive Bottle Liquid Switcher + 5-chapter progress dots */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="pointer-events-auto flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1">
              <span className="text-xs font-mono text-[#E8F1EF]/70 pr-1 shrink-0 hidden md:inline-flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-[#F2A63B]" />
                Tap scent:
              </span>
              {storyProducts.map((p) => {
                const selected = p.id === activeProduct.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedProductId(p.id)}
                    className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap inline-flex items-center gap-2 border transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#F2A63B] text-[#101819] border-[#F2A63B]'
                        : 'bg-[#062B2F]/80 text-[#E8F1EF] border-[#E8F1EF]/20 hover:border-[#F2A63B]/70'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0"
                      style={{ backgroundColor: p.liquidColorHex }}
                    />
                    <span>{p.name}</span>
                  </button>
                );
              })}
            </div>

            <div className="pointer-events-auto flex items-center gap-2 self-start sm:self-auto">
              <span className="text-xs font-mono text-[#E8F1EF]/70">
                Drag bottle · Scroll story
              </span>
              <div className="flex items-center gap-1.5" aria-hidden="true">
                {CHAPTERS.map((c) => (
                  <span
                    key={c.index}
                    className={`h-1.5 rounded-full transition-all duration-300 ${
                      c.index === chapterIdx ? 'w-6 bg-[#F2A63B]' : 'w-2 bg-[#E8F1EF]/30'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default ScrollStory3D;
