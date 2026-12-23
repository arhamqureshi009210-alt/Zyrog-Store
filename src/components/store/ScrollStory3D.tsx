import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowRight, Compass, Volume2, VolumeX } from 'lucide-react';
import { StorefrontProduct, WebsiteConfig } from '../../types/storefront';
import { HERO_DEFAULT_SET, resolveProductImageSet } from '../../utils/productAssets';
import { getEnrichedMeta } from '../../utils/fragranceCopy';
import { ScrollStoryCanvas } from './ScrollStoryCanvas';
import { LineRevealHeading } from './StoreMotion';

interface ScrollStory3DProps {
  config: WebsiteConfig;
  products: StorefrontProduct[];
  onNavigate: (path: string) => void;
}

interface StoryChapterMeta {
  index: number;
  targetProgress: number;
  label: string;
  shortLabel: string;
  title: string;
  getNoteCopy: (p: StorefrontProduct) => { heading: string; list: string[] };
}

const CHAPTERS: StoryChapterMeta[] = [
  {
    index: 0,
    targetProgress: 0,
    label: '01 · Arrival',
    shortLabel: 'Arrival',
    title: 'Distilled into Glass',
    getNoteCopy: (p) => ({
      heading: getEnrichedMeta(p).scentFamily,
      list: [p.category, '18 · 30 · 50ML Extrait'],
    }),
  },
  {
    index: 1,
    targetProgress: 0.28,
    label: '02 · Top Notes',
    shortLabel: 'Top Notes',
    title: 'Sunlit Saffron Opening',
    getNoteCopy: (p) => ({
      heading: 'Opening Volatility',
      list: p.topNotes,
    }),
  },
  {
    index: 2,
    targetProgress: 0.52,
    label: '03 · Heart Notes',
    shortLabel: 'Heart',
    title: 'Immersion in Accord',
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
    targetProgress: 0.74,
    label: '04 · Base Notes',
    shortLabel: 'Base',
    title: 'Warm Woods & Shadow',
    getNoteCopy: (p) => ({
      heading: 'Lasting Sillage',
      list: p.baseNotes,
    }),
  },
  {
    index: 4,
    targetProgress: 0.94,
    label: '05 · Choose',
    shortLabel: 'Choose',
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

  const handleJumpChapter = (targetProgress: number) => {
    const el = wrapperRef.current;
    if (!el) return;
    const topAbs = window.scrollY + el.getBoundingClientRect().top;
    const scrollable = Math.max(1, el.offsetHeight - window.innerHeight);
    window.scrollTo({
      top: topAbs + scrollable * targetProgress,
      behavior: stillFallback ? 'auto' : 'smooth',
    });
  };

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
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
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
              className="text-4xl sm:text-5xl lg:text-6xl font-semibold leading-[1.05] text-[#E8F1EF]"
            />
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
      ref={wrapperRef}
      aria-label="Interactive 3D Fragrance Story"
      className="relative w-full min-h-[290vh] bg-[#062B2F] text-[#E8F1EF]"
    >
      {/* Sticky full-viewport stage — normal browser scroll drives scrollProgress smoothly */}
      <div className="sticky top-0 h-[100svh] w-full overflow-hidden">
        {/* Background Atmospheric Radial Halo */}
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
          className="pointer-events-none hidden lg:block absolute inset-6 rounded-3xl border border-[#E8F1EF]/8"
        />

        {/* Seamless Looping Ambient Video Background */}
        <div className="absolute inset-0">
          <ScrollStoryCanvas
            product={activeProduct}
            scrollProgress={scrollProgress}
            soundMode={soundMode}
            onAudibleChange={setSoundAudible}
            onWebglFailed={() => setWebglFailed(true)}
          />
        </div>

        {/* Non-blocking Editorial HUD Overlay */}
        <div className="pointer-events-none relative z-10 h-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-5 sm:py-8 flex flex-col justify-between">
          {/* Top Bar: Interactive Chapter Pills + Active Price + Skip */}
          <div className="flex items-center justify-between gap-3">
            <div className="pointer-events-auto flex items-center gap-1.5 rounded-2xl bg-[#062B2F]/92 border border-[#E8F1EF]/16 p-1.5">
              {CHAPTERS.map((c) => {
                const isActive = c.index === chapterIdx;
                return (
                  <button
                    key={c.index}
                    type="button"
                    onClick={() => handleJumpChapter(c.targetProgress)}
                    className={`min-h-[34px] px-2.5 sm:px-3 rounded-xl text-xs font-mono transition-colors cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'bg-[#F2A63B] text-[#101819] font-semibold'
                        : 'text-[#E8F1EF]/75 hover:text-[#E8F1EF]'
                    }`}
                  >
                    <span className="hidden md:inline">0{c.index + 1} {c.shortLabel}</span>
                    <span className="md:hidden">0{c.index + 1}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleSkipStory}
              className="pointer-events-auto min-h-[44px] px-4 rounded-xl bg-[#062B2F]/92 border border-[#E8F1EF]/20 hover:border-[#F2A63B] text-xs font-semibold text-[#E8F1EF] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>Skip story</span>
              <ArrowDown className="w-3.5 h-3.5 text-[#F2A63B]" />
            </button>
          </div>

          {/* Center-Left Editorial Headline & Chapter Story */}
          <div className="grid grid-cols-1 lg:grid-cols-12 items-end lg:items-center gap-6 my-auto">
            <div className="lg:col-span-5 space-y-4 pointer-events-auto bg-[#062B2F]/90 sm:bg-[#062B2F]/78 p-5 sm:p-6 rounded-3xl border border-[#E8F1EF]/14">
              {chapterIdx === 0 ? (
                <>
                  <p className="text-xs font-mono uppercase tracking-[0.18em] text-[#F2A63B] font-semibold">
                    {config.heroEyebrow || 'Artisanal Perfumery · Extrait Collection'}
                  </p>
                  <LineRevealHeading
                    as="h1"
                    lines={['Presence distilled', 'into glass.']}
                    className="text-3xl sm:text-5xl lg:text-[54px] font-semibold leading-[1.04] text-[#E8F1EF]"
                  />
                  <p className="text-sm sm:text-base leading-relaxed text-[#E8F1EF]/85 max-w-md hidden sm:block">
                    {config.heroSubheadline ||
                      'Concentrated extraits compounded fresh in 18ML, 30ML, and 50ML flacons across Pakistan.'}
                  </p>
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
                      <span>Inspect {activeProduct.name} · Rs. {startingPrice.toLocaleString()}</span>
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
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-1 text-xs font-mono text-[#E8F1EF]">
                    {chapterNotes.list.map((note, idx) => (
                      <React.Fragment key={note}>
                        {idx > 0 && <span aria-hidden="true" className="text-[#F2A63B]">·</span>}
                        <span>{note}</span>
                      </React.Fragment>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => onNavigate(`/product/${activeProduct.slug}`)}
                      className="min-h-[44px] px-5 rounded-xl bg-[#F2A63B] hover:bg-[#f5b459] text-[#101819] text-xs font-semibold uppercase tracking-[0.12em] inline-flex items-center gap-2 transition-colors cursor-pointer"
                    >
                      <span>Choose {activeProduct.name} · Rs. {startingPrice.toLocaleString()}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Bottom Bar: Interactive Bottle Liquid Switcher + Drag Instruction */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="pointer-events-auto flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1">
              <span className="text-xs font-mono text-[#E8F1EF]/75 pr-1 shrink-0 hidden md:inline">
                Tint:
              </span>
              {storyProducts.map((p) => {
                const selected = p.id === activeProduct.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedProductId(p.id)}
                    className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap inline-flex items-center gap-2 border transition-colors cursor-pointer ${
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

            <div className="pointer-events-auto flex items-center gap-2 self-start sm:self-auto">
              <button
                type="button"
                data-hero-sound-toggle
                onClick={() => setSoundMode(soundAudible ? 'off' : 'on')}
                aria-label={soundAudible ? 'Mute video sound' : 'Enable video sound'}
                className="min-h-[38px] px-3 rounded-xl bg-[#062B2F]/90 hover:border-[#F2A63B] border border-[#E8F1EF]/20 text-xs font-mono text-[#E8F1EF] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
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
              <div className="rounded-xl bg-[#062B2F]/70 px-3 py-1.5 border border-[#E8F1EF]/12 hidden sm:flex items-center">
                <span className="text-xs font-mono text-[#E8F1EF]/80">
                  Scroll to explore chapters
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default ScrollStory3D;
