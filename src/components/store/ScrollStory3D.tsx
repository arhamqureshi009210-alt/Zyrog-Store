import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Compass,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { StorefrontProduct, WebsiteConfig } from '../../types/storefront';
import { HERO_DEFAULT_SET, resolveProductImageSet } from '../../utils/productAssets';
import { getEnrichedMeta } from '../../utils/fragranceCopy';
import { ScrollStoryCanvas } from './ScrollStoryCanvas';

interface ScrollStory3DProps {
  config: WebsiteConfig;
  products: StorefrontProduct[];
  onNavigate: (path: string) => void;
}

interface StoryChapterMeta {
  index: number;
  shortLabel: string;
  title: string;
  getNoteCopy: (p: StorefrontProduct) => { heading: string; list: string[] };
}

const CHAPTERS: StoryChapterMeta[] = [
  {
    index: 0,
    shortLabel: 'Arrival',
    title: 'Presence distilled into glass.',
    getNoteCopy: (p) => ({
      heading: getEnrichedMeta(p).scentFamily,
      list: [p.category, '18 · 30 · 50ML Extrait'],
    }),
  },
  {
    index: 1,
    shortLabel: 'Top Notes',
    title: 'First-Spray Opening',
    getNoteCopy: (p) => ({
      heading: 'Opening Volatility',
      list: p.topNotes,
    }),
  },
  {
    index: 2,
    shortLabel: 'Heart',
    title: 'Core Accord',
    getNoteCopy: (p) => ({
      heading: 'Core Character',
      list:
        p.heartNotes && p.heartNotes.length > 0
          ? p.heartNotes
          : [getEnrichedMeta(p).scentFamily, getEnrichedMeta(p).occasion],
    }),
  },
  {
    index: 3,
    shortLabel: 'Base',
    title: 'Warm Woods & Sillage',
    getNoteCopy: (p) => ({
      heading: 'Lasting Sillage',
      list: p.baseNotes,
    }),
  },
  {
    index: 4,
    shortLabel: 'Choose',
    title: 'Signature Trail',
    getNoteCopy: (p) => ({
      heading: 'Complete Pyramid',
      list: [...p.topNotes.slice(0, 2), ...p.baseNotes.slice(0, 2)],
    }),
  },
];

export const ScrollStory3D: React.FC<ScrollStory3DProps> = ({
  config,
  products,
  onNavigate,
}) => {
  const [chapterIdx, setChapterIdx] = useState(0);
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [soundMode, setSoundMode] = useState<'auto' | 'on' | 'off'>('auto');
  const [soundAudible, setSoundAudible] = useState(false);
  const [stillFallback, setStillFallback] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
      : false
  );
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

  const startingPrice = useMemo(() => {
    const prices = (activeProduct.sizes || []).map((s) => s.price).filter((n) => n > 0);
    return prices.length ? Math.min(...prices) : 619;
  }, [activeProduct.sizes]);

  const heroAsset = useMemo(
    () => resolveProductImageSet(config.heroBannerUrl) || HERO_DEFAULT_SET,
    [config.heroBannerUrl]
  );

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return;
    setStillFallback(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setStillFallback(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  const handleSkipStory = () => {
    const target = document.getElementById('home-collection');
    if (target) {
      target.scrollIntoView({ behavior: stillFallback ? 'auto' : 'smooth', block: 'start' });
    } else {
      onNavigate('/shop');
    }
  };

  const chapter = CHAPTERS[chapterIdx] || CHAPTERS[0];
  const chapterNotes = chapter.getNoteCopy(activeProduct);
  const useStaticHero = stillFallback || webglFailed;

  const isProductOutOfStock =
    !activeProduct.isAvailable ||
    (typeof activeProduct.stockMl === 'number' &&
      activeProduct.sizes.every((s) => !s.isAvailable || activeProduct.stockMl! < s.ml));

  if (useStaticHero) {
    return (
      <section className="relative bg-[#062B2F] text-[#E8F1EF] overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 72% 45%, rgba(242,166,59,0.16), rgba(108,92,231,0.12) 45%, transparent 72%)',
          }}
        />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-6">
            <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#F2A63B] font-semibold">
              {config.heroEyebrow || 'Artisanal Perfumery · Extrait Collection'}
            </p>
            <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl font-semibold leading-[1.05] text-[#E8F1EF]">
              {config.heroHeadline || 'Presence distilled into glass.'}
            </h1>
            <p className="text-base leading-relaxed text-[#E8F1EF]/85 max-w-xl">
              {config.heroSubheadline ||
                'Concentrated extraits bottled fresh in 18ML, 30ML, and 50ML flacons with nationwide Cash on Delivery across Pakistan.'}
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
                onClick={() => onNavigate('/scent-finder')}
                className="min-h-[48px] px-5 rounded-xl border border-[#E8F1EF]/30 text-[#E8F1EF] hover:border-[#F2A63B] text-sm font-medium inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Compass className="w-4 h-4 text-[#F2A63B]" />
                <span>Scent Finder</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative rounded-3xl overflow-hidden border border-[#E8F1EF]/18 bg-[#0A373C] aspect-[4/3] shadow-2xl">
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
      aria-label="Interactive Fragrance Showcase Hero"
      className="relative w-full min-h-[580px] sm:min-h-[620px] lg:min-h-[min(82svh,720px)] overflow-x-clip overflow-y-hidden bg-[#062B2F] text-[#E8F1EF] flex flex-col"
    >
      {/* Background Atmospheric Radial Halo synced to active tab */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-all duration-700"
        style={{
          background:
            chapterIdx === 1
              ? 'radial-gradient(circle at 60% 45%, rgba(242,166,59,0.22), rgba(6,43,47,0) 64%)'
              : chapterIdx === 2
              ? 'radial-gradient(circle at 58% 48%, rgba(108,92,231,0.22), rgba(6,43,47,0) 62%)'
              : chapterIdx === 4
              ? 'radial-gradient(circle at 58% 42%, rgba(108,92,231,0.28), rgba(242,166,59,0.08) 40%, rgba(6,43,47,0) 68%)'
              : 'radial-gradient(circle at 60% 50%, rgba(14,89,96,0.48), rgba(6,43,47,0) 65%)',
        }}
      />

      {/* Subtle Architectural Edge Frame */}
      <div
        aria-hidden="true"
        className="pointer-events-none hidden lg:block absolute inset-5 rounded-3xl border border-[#E8F1EF]/8"
      />

      {/* Seamless Looping Ambient Video Background */}
      <div className="absolute inset-0">
        <ScrollStoryCanvas
          product={activeProduct}
          scrollProgress={chapterIdx / 4}
          soundMode={soundMode}
          onAudibleChange={setSoundAudible}
          onWebglFailed={() => setWebglFailed(true)}
        />
      </div>

      {/* Compact Single-Viewport Editorial Hero Overlay (Zero long scroll trap or vertical clipping) */}
      <div className="pointer-events-none relative z-10 flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-5 sm:py-7 flex flex-col justify-between gap-6">
        {/* Top Row: Quick Explore button + Sound Toggle */}
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            data-hero-sound-toggle
            onClick={() => setSoundMode(soundAudible ? 'off' : 'on')}
            aria-label={soundAudible ? 'Mute video sound' : 'Enable video sound'}
            className="pointer-events-auto min-h-[40px] px-3.5 rounded-xl bg-[#062B2F]/90 hover:border-[#F2A63B] border border-[#E8F1EF]/20 text-xs font-mono text-[#E8F1EF] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            {soundAudible ? (
              <>
                <Volume2 className="w-3.5 h-3.5 text-[#F2A63B]" />
                <span>Sound on</span>
              </>
            ) : (
              <>
                <VolumeX className="w-3.5 h-3.5 text-[#F2A63B]" />
                <span>Tap for sound</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleSkipStory}
            className="pointer-events-auto min-h-[40px] px-4 rounded-xl bg-[#062B2F]/90 border border-[#E8F1EF]/20 hover:border-[#F2A63B] text-xs font-semibold text-[#E8F1EF] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <span>Collection</span>
            <ArrowDown className="w-3.5 h-3.5 text-[#F2A63B]" />
          </button>
        </div>

        {/* Main Hero Card with Click-to-Switch Tabs (no scrolling required!) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-6 my-auto">
          <div className="lg:col-span-7 xl:col-span-6 space-y-5 pointer-events-auto bg-[#062B2F]/88 sm:bg-[#062B2F]/80 backdrop-blur-md p-5 sm:p-7 rounded-3xl border border-[#E8F1EF]/16 shadow-2xl">
            {/* Compact Interactive Story Tabs */}
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E8F1EF]/12">
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar min-w-0">
                {CHAPTERS.map((c) => {
                  const isActive = c.index === chapterIdx;
                  return (
                    <button
                      key={c.index}
                      type="button"
                      onClick={() => setChapterIdx(c.index)}
                      className={`min-h-[34px] px-2.5 rounded-xl text-[11px] sm:text-xs font-mono transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        isActive
                          ? 'bg-[#F2A63B] text-[#101819] font-semibold'
                          : 'text-[#E8F1EF]/75 hover:text-[#E8F1EF] hover:bg-white/10'
                      }`}
                    >
                      <span className="hidden md:inline">0{c.index + 1} {c.shortLabel}</span>
                      <span className="md:hidden">{c.shortLabel}</span>
                    </button>
                  );
                })}
              </div>
              <div className="hidden sm:flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  aria-label="Previous note stage"
                  onClick={() => setChapterIdx((i) => (i - 1 + CHAPTERS.length) % CHAPTERS.length)}
                  className="w-8 h-8 rounded-lg border border-[#E8F1EF]/16 hover:border-[#F2A63B] flex items-center justify-center text-[#E8F1EF] cursor-pointer transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  aria-label="Next note stage"
                  onClick={() => setChapterIdx((i) => (i + 1) % CHAPTERS.length)}
                  className="w-8 h-8 rounded-lg border border-[#E8F1EF]/16 hover:border-[#F2A63B] flex items-center justify-center text-[#E8F1EF] cursor-pointer transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {chapterIdx === 0 ? (
              <div className="space-y-3.5 min-h-[168px] flex flex-col justify-center">
                <p className="text-xs font-mono uppercase tracking-[0.18em] text-[#F2A63B] font-semibold">
                  {config.heroEyebrow || 'Haute Parfumerie · Extrait Collection'}
                </p>
                <h1
                  className="font-serif text-3xl sm:text-4xl xl:text-[50px] font-bold leading-[1.08] text-[#E8F1EF]"
                  style={{ textWrap: 'balance' }}
                >
                  {config.heroHeadline || 'Presence distilled into glass.'}
                </h1>
                <p className="text-sm sm:text-base leading-relaxed text-[#E8F1EF]/85 max-w-lg">
                  {config.heroSubheadline ||
                    'Eight concentrated compositions crafted for lasting projection across warm citrus, smoked leather, amber woods, and pure musk.'}
                </p>
              </div>
            ) : (
              <div className="space-y-3.5 min-h-[168px] flex flex-col justify-center">
                <p className="text-xs font-mono uppercase tracking-[0.18em] text-[#F2A63B] font-semibold">
                  {activeProduct.name} · {chapterNotes.heading}
                </p>
                <h2 className="font-serif text-3xl sm:text-4xl font-semibold leading-[1.08] text-[#E8F1EF]">
                  {chapter.title}
                </h2>
                <p className="text-sm sm:text-base text-[#E8F1EF]/85 max-w-md">
                  {getEnrichedMeta(activeProduct).wearProfile}
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {chapterNotes.list.map((note) => (
                    <span
                      key={note}
                      className="px-3 py-1 rounded-lg bg-[#E8F1EF]/10 border border-[#E8F1EF]/16 text-xs font-mono text-[#E8F1EF]"
                    >
                      {note}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('/shop')}
                className="min-h-[48px] px-7 rounded-xl bg-[#F2A63B] hover:bg-[#f5b459] text-[#101819] text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer shadow-md"
              >
                <span>Shop perfumes</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate(`/product/${activeProduct.slug}`)}
                className="min-h-[48px] px-5 rounded-xl border border-[#E8F1EF]/30 text-[#E8F1EF] hover:border-[#F2A63B] text-sm font-medium inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <span>
                  Inspect {activeProduct.name}
                  {isProductOutOfStock ? ' · Out of Stock' : ` · Rs. ${startingPrice.toLocaleString()}`}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Bottom Bar: Interactive Bottle Liquid Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="pointer-events-auto flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1">
            <span className="text-xs font-mono text-[#E8F1EF]/75 pr-1 shrink-0 hidden md:inline">
              Explore scent:
            </span>
            {storyProducts.map((p) => {
              const selected = p.id === activeProduct.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedProductId(p.id)}
                  className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap inline-flex items-center gap-2 border transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#F2A63B] text-[#101819] border-[#F2A63B]'
                      : 'bg-[#062B2F]/82 text-[#E8F1EF] border-[#E8F1EF]/20 hover:border-[#F2A63B]/70'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="w-2.5 h-2.5 rounded-full border border-black/25 shrink-0"
                    style={{ backgroundColor: p.liquidColorHex }}
                  />
                  <span>{p.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};

export default ScrollStory3D;
