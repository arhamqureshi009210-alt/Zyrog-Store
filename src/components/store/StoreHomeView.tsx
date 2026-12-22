import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Clock,
  Compass,
  Crown,
  Droplets,
  Flower2,
  ShieldCheck,
  Sparkles,
  Truck,
  User,
  RotateCcw,
} from 'lucide-react';
import { PerfumeCollectionType, StorefrontProduct, WebsiteConfig } from '../../types/storefront';
import {
  getEnrichedMeta,
  MOOD_FINDER_CARDS,
  NOTE_FILTERS,
} from '../../utils/fragranceCopy';
import { ScrollStage3D } from './ScrollStage3D';
import { SculpturalProductCard } from './SculpturalProductCard';
import { ProductQuickViewModal } from './ProductQuickViewModal';
import { PWAInstallButton } from '../PWAInstallButton';

interface StoreHomeViewProps {
  config: WebsiteConfig;
  products: StorefrontProduct[];
  isDark: boolean;
  onNavigate: (path: string) => void;
  onAddToCart: (product: StorefrontProduct, ml: number, qty?: number) => void;
}

// Re-export sculptural card as ProductCard so all storefront views share the new design seamlessly
export const ProductCard = SculpturalProductCard;

const COLLECTION_TABS: Array<{
  id: 'all' | PerfumeCollectionType;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'all', label: 'All Extraits', Icon: Sparkles },
  { id: 'signature', label: 'Signature Icons', Icon: Crown },
  { id: 'men', label: 'Men', Icon: User },
  { id: 'women', label: 'Women', Icon: Flower2 },
  { id: 'unisex', label: 'Unisex', Icon: Droplets },
];

export const StoreHomeView: React.FC<StoreHomeViewProps> = ({
  config,
  products,
  isDark,
  onNavigate,
  onAddToCart,
}) => {
  const [categoryTab, setCategoryTab] = useState<'all' | PerfumeCollectionType>('all');
  const [activeNote, setActiveNote] = useState<string>('all');
  const [activeMood, setActiveMood] = useState<string>('office');
  const [quickViewProduct, setQuickViewProduct] = useState<StorefrontProduct | null>(null);

  const signaturePair = useMemo(
    () => products.filter((p) => p.collectionType === 'signature').slice(0, 2),
    [products]
  );

  const filteredCollection = useMemo(() => {
    return products.filter((p) => {
      if (categoryTab !== 'all' && p.collectionType !== categoryTab) return false;
      if (activeNote !== 'all') {
        const meta = getEnrichedMeta(p);
        const notesText = [...p.topNotes, ...p.baseNotes, ...meta.moodTags].join(' ').toLowerCase();
        if (!notesText.includes(activeNote)) return false;
      }
      return true;
    });
  }, [products, categoryTab, activeNote]);

  const moodMatches = useMemo(() => {
    const matches = products.filter((p) => getEnrichedMeta(p).moodTags.includes(activeMood));
    return matches.length > 0 ? matches.slice(0, 3) : products.slice(0, 3);
  }, [products, activeMood]);

  return (
    <div className="w-full">
      {/* 1. Pure Scroll-Driven 3D Interactive Perfume Experience */}
      <ScrollStage3D
        products={products}
        eyebrow={config.heroEyebrow}
        headline={config.heroHeadline}
        subheadline={config.heroSubheadline}
        ctaText={config.heroCtaText}
        heroBannerUrl={config.heroBannerUrl}
        isDark={isDark}
        onNavigate={onNavigate}
        onAddToCart={onAddToCart}
      />

      {/* 2. Signature Icons Spotlight — Asymmetric Editorial Feature */}
      {signaturePair.length > 0 && (
        <section className="max-w-7xl mx-auto px-5 md:px-10 pt-12 pb-12 space-y-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-2 max-w-xl">
              <p className="text-[11px] font-mono uppercase tracking-[0.26em] text-[#a4133c] dark:text-[#ff8fa3]">
                House Signatures
              </p>
              <h2
                className="font-serif text-4xl sm:text-5xl font-medium tracking-tight text-[#2b0b15] dark:text-[#fff0f3]"
                style={{ textWrap: 'balance' }}
              >
                Two Defining Compositions
              </h2>
              <p className="text-sm text-[#590d22]/75 dark:text-[#ffccd5]/75">
                Created as the architectural pillars of ZYROG — contrasting bright citrus woods with spiced leather.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/shop?filter=signature')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white dark:bg-[#1c0910] border border-[#590d22]/15 dark:border-[#ffccd5]/15 text-[11px] font-medium uppercase tracking-[0.16em] text-[#590d22] dark:text-[#fff0f3] hover:border-[#a4133c] dark:hover:border-[#ff8fa3] transition-colors cursor-pointer self-start md:self-auto whitespace-nowrap"
            >
              <span>View Signatures</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-7">
            {signaturePair.map((prod) => (
              <SculpturalProductCard
                key={prod.id}
                product={prod}
                featured
                onNavigate={onNavigate}
                onAddToCart={onAddToCart}
                onQuickView={setQuickViewProduct}
              />
            ))}
          </div>
        </section>
      )}

      {/* 3. Interactive Categorized Fragrance Wardrobe */}
      <section className="max-w-7xl mx-auto px-5 md:px-10 py-16 space-y-8">
        <div className="rounded-3xl bg-[#fff0f3] dark:bg-[#19070d] border border-[#590d22]/10 dark:border-[#ffccd5]/10 p-6 sm:p-8 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
            <div className="space-y-2 max-w-xl">
              <p className="text-[11px] font-mono uppercase tracking-[0.26em] text-[#a4133c] dark:text-[#ff8fa3]">
                Curated Wardrobe
              </p>
              <h2
                className="font-serif text-4xl sm:text-5xl font-medium tracking-tight text-[#2b0b15] dark:text-[#fff0f3]"
                style={{ textWrap: 'balance' }}
              >
                Explore by Collection &amp; Note
              </h2>
              <p className="text-sm text-[#590d22]/75 dark:text-[#ffccd5]/75">
                Every creation is available in 18ML travel, 30ML signature, and 50ML collector flacons.
              </p>
            </div>

            {/* Primary Category Switcher */}
            <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl bg-white dark:bg-[#240b14] border border-[#590d22]/10 dark:border-[#ffccd5]/10">
              {COLLECTION_TABS.map(({ id, label, Icon }) => {
                const active = categoryTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setCategoryTab(id)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[11px] font-medium whitespace-nowrap transition-all cursor-pointer ${
                      active
                        ? 'bg-[#590d22] text-[#fff0f3] dark:bg-[#a4133c] shadow-sm'
                        : 'text-[#590d22]/75 dark:text-[#ffccd5]/75 hover:bg-[#fff0f3] dark:hover:bg-[#35111d]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Secondary Olfactory Note Filter Row */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#590d22]/10 dark:border-[#ffccd5]/10">
            <div className="flex flex-wrap items-center gap-1.5">
              {NOTE_FILTERS.map((note) => {
                const active = activeNote === note.id;
                return (
                  <button
                    key={note.id}
                    type="button"
                    onClick={() => setActiveNote(note.id)}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#800f2f] text-[#fff0f3] dark:bg-[#ffccd5] dark:text-[#590d22] font-semibold'
                        : 'text-[#590d22]/75 dark:text-[#ffccd5]/75 hover:bg-white/80 dark:hover:bg-[#2a0f18]'
                    }`}
                  >
                    {note.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-[#800f2f] dark:text-[#ffb3c1]">
              <span>
                {filteredCollection.length}{' '}
                {filteredCollection.length === 1 ? 'scent' : 'scents'}
              </span>
              {(categoryTab !== 'all' || activeNote !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setCategoryTab('all');
                    setActiveNote('all');
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-sans font-medium text-[#a4133c] dark:text-[#ff8fa3] hover:underline cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {filteredCollection.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[#590d22]/20 dark:border-[#ffccd5]/20 py-16 text-center space-y-3">
            <p className="font-serif text-2xl text-[#2b0b15] dark:text-[#fff0f3]">
              No scents match that combination yet.
            </p>
            <button
              type="button"
              onClick={() => {
                setCategoryTab('all');
                setActiveNote('all');
              }}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#590d22] text-[#fff0f3] dark:bg-[#a4133c] text-xs font-medium cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Show All 8 Perfumes</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {filteredCollection.map((product) => (
              <SculpturalProductCard
                key={product.id}
                product={product}
                onNavigate={onNavigate}
                onAddToCart={onAddToCart}
                onQuickView={setQuickViewProduct}
              />
            ))}
          </div>
        )}
      </section>

      {/* 4. Interactive Mood & Occasion Scent Finder */}
      <section className="max-w-7xl mx-auto px-5 md:px-10 py-10 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2 max-w-xl">
            <p className="text-[11px] font-mono uppercase tracking-[0.26em] text-[#a4133c] dark:text-[#ff8fa3] inline-flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5" />
              <span>Scent Finder</span>
            </p>
            <h2
              className="font-serif text-4xl sm:text-5xl font-medium tracking-tight text-[#2b0b15] dark:text-[#fff0f3]"
              style={{ textWrap: 'balance' }}
            >
              Choose by Occasion
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-[#590d22]/75 dark:text-[#ffccd5]/75 max-w-sm">
            Select a setting to see which official ZYROG extrait matches the moment best.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {MOOD_FINDER_CARDS.map((card) => {
            const active = activeMood === card.id;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => setActiveMood(card.id)}
                className={`text-left p-5 rounded-2xl border transition-all cursor-pointer space-y-2 ${
                  active
                    ? 'bg-[#590d22] text-[#fff0f3] border-[#590d22] dark:bg-[#a4133c] dark:border-[#a4133c] shadow-lg'
                    : 'bg-white dark:bg-[#1a0910] text-[#2b0b15] dark:text-[#fff0f3] border-[#590d22]/12 dark:border-[#ffccd5]/12 hover:border-[#a4133c]/45'
                }`}
              >
                <h3 className="font-serif text-2xl font-medium">{card.label}</h3>
                <p
                  className={`text-xs leading-relaxed ${
                    active ? 'text-[#ffccd5]' : 'text-[#590d22]/75 dark:text-[#ffccd5]/75'
                  }`}
                >
                  {card.subtitle}
                </p>
                <p
                  className={`text-[10px] font-mono tracking-wider pt-1 ${
                    active ? 'text-[#fff0f3]/90' : 'text-[#a4133c] dark:text-[#ff8fa3]'
                  }`}
                >
                  {card.hint}
                </p>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 pt-2">
          {moodMatches.map((prod) => (
            <SculpturalProductCard
              key={`mood-${prod.id}`}
              product={prod}
              onNavigate={onNavigate}
              onAddToCart={onAddToCart}
              onQuickView={setQuickViewProduct}
            />
          ))}
        </div>
      </section>

      {/* 5. The House of ZYROG — Contained Sculptural Craftsmanship Showcase */}
      <section className="max-w-7xl mx-auto px-5 md:px-10 pt-14 pb-8">
        <div className="rounded-[2rem] bg-[#590d22] dark:bg-[#1c0810] text-[#fff0f3] border border-[#ffccd5]/15 p-8 sm:p-12 md:p-16 space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
            <div className="lg:col-span-7 space-y-4">
              <p className="text-[11px] font-mono uppercase tracking-[0.26em] text-[#ffb3c1]">
                The House of ZYROG
              </p>
              <h2
                className="font-serif text-4xl sm:text-5xl font-medium leading-[1.08]"
                style={{ textWrap: 'balance' }}
              >
                {config.aboutHeading}
              </h2>
            </div>
            <div className="lg:col-span-5 space-y-5">
              <p className="text-sm leading-relaxed text-[#ffccd5]/90">{config.aboutStory}</p>
              <div className="flex flex-wrap items-center gap-3">
                <PWAInstallButton
                  variant="outline"
                  label="Download Web App"
                  className="!rounded-xl !bg-[#fff0f3] !text-[#590d22] !border-[#fff0f3] hover:!bg-[#ffccd5]"
                />
                <button
                  type="button"
                  onClick={() => onNavigate('/about')}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl border border-[#ffccd5]/35 text-[11px] font-medium uppercase tracking-[0.16em] text-[#fff0f3] hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <span>Our Story</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-8 border-t border-[#ffccd5]/15">
            {[
              { title: config.aboutHighlightOneTitle, text: config.aboutHighlightOneText, num: '01' },
              { title: config.aboutHighlightTwoTitle, text: config.aboutHighlightTwoText, num: '02' },
              { title: config.aboutHighlightThreeTitle, text: config.aboutHighlightThreeText, num: '03' },
            ].map((h) => (
              <div
                key={h.num}
                className="rounded-2xl p-6 bg-[#470a1b] dark:bg-[#260c16] border border-[#ffccd5]/12 space-y-2.5"
              >
                <span className="text-[11px] font-mono tracking-[0.22em] text-[#ff8fa3]">
                  {h.num}
                </span>
                <h3 className="font-serif text-2xl font-medium">{h.title}</h3>
                <p className="text-xs leading-relaxed text-[#ffccd5]/80">{h.text}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 pt-6 border-t border-[#ffccd5]/15">
            {[
              { icon: Sparkles, title: 'Extrait Oils', desc: 'High concentration for lasting sillage' },
              { icon: Truck, title: 'Nationwide COD', desc: 'Fast doorstep delivery across Pakistan' },
              { icon: ShieldCheck, title: 'QR Receipt Verify', desc: 'Every bottle backed by verified invoice' },
              { icon: Clock, title: '7-Day Exchange', desc: 'Simple returns via receipt scan' },
            ].map(({ icon: Icon, title, desc }) => (
              <div key={title} className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#800f2f] dark:bg-[#32101d] flex items-center justify-center shrink-0 text-[#ffb3c1]">
                  <Icon className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#fff0f3]">
                    {title}
                  </p>
                  <p className="text-[11px] text-[#ffccd5]/78 mt-0.5">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Instant Quick View Modal */}
      <ProductQuickViewModal
        product={quickViewProduct}
        onClose={() => setQuickViewProduct(null)}
        onNavigate={onNavigate}
        onAddToCart={onAddToCart}
      />
    </div>
  );
};
