import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Wind } from 'lucide-react';
import { StorefrontProduct } from '../../types/storefront';
import { ZyrogBottle3D } from './ZyrogBottle3D';
import { MistButton } from './MistButton';

interface ScrollMistShowcaseProps {
  product: StorefrontProduct;
  isDark: boolean;
  onNavigate: (path: string) => void;
}

const CHAPTERS = [
  {
    num: '01',
    eyebrow: 'Opening Accord',
    title: 'First Impression in Motion',
    body: 'Bright top notes disperse cleanly in a micro-fine cloud engineered for balanced projection without overwhelming the room.',
  },
  {
    num: '02',
    eyebrow: 'Atomizer Reveal',
    title: 'Pure Extrait Mist',
    body: 'As you scroll, the weighted magnetic cap lifts to reveal the precision-milled atomizer and live volumetric mist — calibrated to distribute fine droplets evenly across skin and pulse points.',
  },
  {
    num: '03',
    eyebrow: 'Lasting Sillage',
    title: 'Built for 10+ Hour Wear',
    body: 'High-concentration base notes anchor into warm amber, musk, and woods so your signature scent stays unmistakable from morning briefing to late evening.',
  },
];

/**
 * Scroll-driven sticky 3D narrative showcase linking marketing story chapters
 * directly to the interactive Three.js flacon rotation, cap lift, and mist spray.
 */
export const ScrollMistShowcase: React.FC<ScrollMistShowcaseProps> = ({
  product,
  isDark,
  onNavigate,
}) => {
  const containerRef = useRef<HTMLElement | null>(null);
  const [progress, setProgress] = useState(0);
  const [mistTrigger, setMistTrigger] = useState(0);

  useEffect(() => {
    let ticking = false;
    const update = () => {
      ticking = false;
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const scrollable = Math.max(1, el.offsetHeight - window.innerHeight);
      const raw = -rect.top / scrollable;
      const clamped = Math.max(0, Math.min(1, raw));
      setProgress(clamped);
    };

    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(update);
      }
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  const activeChapter = progress < 0.34 ? 0 : progress < 0.72 ? 1 : 2;

  return (
    <section
      ref={containerRef}
      className="relative border-y border-[#590d22]/12 dark:border-[#ffccd5]/12 bg-[#fff5f7] dark:bg-[#16070c]"
    >
      <div className="max-w-7xl mx-auto px-5 md:px-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Left Sticky Interactive 3D Flacon */}
          <div className="lg:col-span-6 lg:sticky lg:top-20 py-10 lg:py-16">
            <div className="relative h-[360px] sm:h-[440px] lg:h-[520px] border border-[#590d22]/15 dark:border-[#ffccd5]/15 overflow-hidden">
              <ZyrogBottle3D
                product={product}
                selectedMl={50}
                isDark={isDark}
                compact
                scrollProgress={progress}
                mistTrigger={mistTrigger}
                showControls={false}
              />
            </div>

            <div className="mt-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 flex-1 min-w-0">
                <span className="text-[10px] font-mono uppercase tracking-[0.22em] text-[#800f2f] dark:text-[#ffb3c1] shrink-0">
                  {String(activeChapter + 1).padStart(2, '0')} / 03
                </span>
                <div className="h-[2px] flex-1 bg-[#590d22]/15 dark:bg-[#ffccd5]/15 overflow-hidden">
                  <div
                    className="h-full bg-[#a4133c] dark:bg-[#ff8fa3] transition-[width] duration-150"
                    style={{ width: `${Math.max(8, progress * 100)}%` }}
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMistTrigger((n) => n + 1)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[10px] font-mono uppercase tracking-[0.18em] bg-[#590d22] text-[#fff0f3] dark:bg-[#a4133c] hover:bg-[#800f2f] transition-colors cursor-pointer shrink-0"
              >
                <Wind className="w-3 h-3" />
                <span>Spray Mist</span>
              </button>
            </div>
          </div>

          {/* Right Scrolling Storytelling Chapters */}
          <div className="lg:col-span-6 py-4 lg:py-20 space-y-12 lg:space-y-40">
            {CHAPTERS.map((ch, idx) => {
              const isCurrent = activeChapter === idx;
              return (
                <div
                  key={ch.num}
                  className={`space-y-4 transition-opacity duration-300 border-b pb-8 ${
                    isCurrent
                      ? 'border-[#a4133c]/45 dark:border-[#ff8fa3]/45 opacity-100'
                      : 'border-[#590d22]/12 dark:border-[#ffccd5]/12 opacity-60'
                  }`}
                >
                  <p className="text-[11px] font-mono uppercase tracking-[0.26em] text-[#a4133c] dark:text-[#ff8fa3]">
                    {ch.num} · {ch.eyebrow}
                  </p>
                  <h2 className="font-serif text-3xl sm:text-4xl md:text-5xl font-medium leading-tight text-[#2b0b15] dark:text-[#fff0f3]">
                    {ch.title}
                  </h2>
                  <p className="text-sm sm:text-base leading-relaxed text-[#590d22]/85 dark:text-[#ffccd5]/80 max-w-lg">
                    {ch.body}
                  </p>
                  {idx === 1 && (
                    <div className="pt-2 text-xs font-mono text-[#800f2f] dark:text-[#ffb3c1] space-y-1">
                      <div>Top: {product.topNotes.join(' · ')}</div>
                      <div>Base: {product.baseNotes.join(' · ')}</div>
                    </div>
                  )}
                  {idx === 2 && (
                    <div className="pt-3">
                      <MistButton
                        variant="primary"
                        onClick={() => onNavigate(`/product/${product.slug}`)}
                        className="px-6 py-3 text-[11px] font-semibold uppercase tracking-[0.2em]"
                      >
                        <span>Experience {product.name}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </MistButton>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
