import React, { useMemo, useState, useEffect } from 'react';
import {
  Search,
  Sparkles,
  Crown,
  User,
  Flower2,
  Droplets,
  RotateCcw,
  ArrowUpDown,
  Scale,
} from 'lucide-react';
import { StorefrontProduct, PerfumeCollectionType } from '../../types/storefront';
import { getEnrichedMeta, NOTE_FILTERS } from '../../utils/fragranceCopy';
import { SculpturalProductCard } from './SculpturalProductCard';
import { ProductQuickViewModal } from './ProductQuickViewModal';
import { LineRevealHeading } from './StoreMotion';

interface StoreCatalogViewProps {
  products: StorefrontProduct[];
  isLoading?: boolean;
  initialFilter?: string;
  initialQuery?: string;
  initialNote?: string;
  initialOccasion?: string;
  wishlistIds?: string[];
  onToggleWishlist?: (id: string) => void;
  compareIds?: string[];
  onToggleCompare?: (id: string) => void;
  onOpenCompare?: () => void;
  onNavigate: (path: string) => void;
  onAddToCart: (product: StorefrontProduct, ml: number, qty?: number) => void;
}

const FILTERS: Array<{
  id: 'all' | PerfumeCollectionType;
  label: string;
  title: string;
  subtitle: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'all',
    label: 'All Perfumes',
    title: 'The Complete Collection',
    subtitle: 'Concentrated ZYROG compositions available in 18ML, 30ML, and 50ML bottles.',
    Icon: Sparkles,
  },
  {
    id: 'signature',
    label: 'Signature',
    title: 'Signature Perfumes',
    subtitle: 'Our defining house creations bridging citrus woods and spiced leather.',
    Icon: Crown,
  },
  {
    id: 'men',
    label: 'Men',
    title: "Men's Perfumes",
    subtitle: 'Tailored woody and aromatic blends built for presence from day to evening.',
    Icon: User,
  },
  {
    id: 'women',
    label: 'Women',
    title: "Women's Perfumes",
    subtitle: 'Radiant berries, dark patchouli, and warm brown sugar balanced in harmony.',
    Icon: Flower2,
  },
  {
    id: 'unisex',
    label: 'Unisex',
    title: 'Unisex Editions',
    subtitle: 'Modern extraits layered with citrus, caramel, spices, amber, and musk.',
    Icon: Droplets,
  },
];

const PRICE_RANGES = [
  { id: 'all', label: 'All Prices' },
  { id: 'under-1000', label: 'Under Rs. 1,000' },
  { id: '1000-1800', label: 'Rs. 1,000 – 1,800' },
  { id: 'over-1800', label: 'Over Rs. 1,800' },
] as const;

export const StoreCatalogView: React.FC<StoreCatalogViewProps> = ({
  products,
  isLoading = false,
  initialFilter,
  initialQuery = '',
  initialNote = 'all',
  initialOccasion = '',
  wishlistIds = [],
  onToggleWishlist,
  compareIds = [],
  onToggleCompare,
  onOpenCompare,
  onNavigate,
  onAddToCart,
}) => {
  const [filter, setFilter] = useState<'all' | PerfumeCollectionType>(() =>
    initialFilter && ['signature', 'men', 'women', 'unisex'].includes(initialFilter)
      ? (initialFilter as PerfumeCollectionType)
      : 'all'
  );
  const [noteFilter, setNoteFilter] = useState<string>(initialNote || 'all');
  const [occasionFilter, setOccasionFilter] = useState<string>(initialOccasion || '');
  const [priceRange, setPriceRange] = useState<'all' | 'under-1000' | '1000-1800' | 'over-1800'>('all');
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc' | 'name'>('featured');
  const [search, setSearch] = useState(initialQuery);
  const [quickViewProduct, setQuickViewProduct] = useState<StorefrontProduct | null>(null);

  useEffect(() => {
    if (initialFilter && ['signature', 'men', 'women', 'unisex'].includes(initialFilter)) {
      setFilter(initialFilter as PerfumeCollectionType);
    } else if (!initialFilter) {
      setFilter('all');
    }
  }, [initialFilter]);

  useEffect(() => {
    setSearch(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    setNoteFilter(initialNote || 'all');
  }, [initialNote]);

  useEffect(() => {
    setOccasionFilter(initialOccasion || '');
  }, [initialOccasion]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = products.filter((p) => {
      if (filter !== 'all' && p.collectionType !== filter) return false;
      const meta = getEnrichedMeta(p);

      if (occasionFilter) {
        if (!meta.moodTags.includes(occasionFilter.toLowerCase())) return false;
      }

      if (noteFilter !== 'all') {
        const noteBlob = [...p.topNotes, ...p.baseNotes, ...meta.moodTags].join(' ').toLowerCase();
        if (!noteBlob.includes(noteFilter)) return false;
      }

      if (priceRange !== 'all') {
        const prices = p.sizes.map((s) => s.price);
        const matchesBand = prices.some((pr) => {
          if (priceRange === 'under-1000') return pr < 1000;
          if (priceRange === '1000-1800') return pr >= 1000 && pr <= 1800;
          return pr > 1800;
        });
        if (!matchesBand) return false;
      }

      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        meta.scentFamily.toLowerCase().includes(q) ||
        meta.tagline.toLowerCase().includes(q) ||
        p.topNotes.some((n) => n.toLowerCase().includes(q)) ||
        p.baseNotes.some((n) => n.toLowerCase().includes(q))
      );
    });

    const minPrice = (p: StorefrontProduct) =>
      Math.min(...(p.sizes.length ? p.sizes.map((s) => s.price) : [0]));

    if (sortBy === 'price-asc') return [...list].sort((a, b) => minPrice(a) - minPrice(b));
    if (sortBy === 'price-desc') return [...list].sort((a, b) => minPrice(b) - minPrice(a));
    if (sortBy === 'name') return [...list].sort((a, b) => a.name.localeCompare(b.name));
    return list;
  }, [products, filter, noteFilter, occasionFilter, priceRange, sortBy, search]);

  const activeMeta = FILTERS.find((f) => f.id === filter) || FILTERS[0];
  const hasFilters =
    filter !== 'all' ||
    noteFilter !== 'all' ||
    priceRange !== 'all' ||
    occasionFilter !== '' ||
    search.trim() !== '';

  const resetAll = () => {
    setFilter('all');
    setNoteFilter('all');
    setPriceRange('all');
    setOccasionFilter('');
    setSearch('');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12 space-y-10">
      <header className="rounded-3xl bg-[#F5FAF9] border border-[#062B2F]/12 p-6 sm:p-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#0E5960] font-semibold">
              ZYROG Fragrance Catalog
            </p>
            <LineRevealHeading
              as="h1"
              lines={[activeMeta.title]}
              className="text-3xl sm:text-5xl font-semibold text-[#101819]"
            />
            <p className="text-base text-[#101819]/75">{activeMeta.subtitle}</p>
          </div>
          <span className="text-xs font-mono tabular-nums text-[#062B2F] font-semibold">
            {filtered.length} {filtered.length === 1 ? 'perfume' : 'perfumes'}
          </span>
        </div>

        {/* Category + Search + Sort */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl bg-[#E8F1EF] border border-[#062B2F]/10">
            {FILTERS.map(({ id, label, Icon }) => {
              const active = filter === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setFilter(id)}
                  className={`min-h-[42px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                    active
                      ? 'bg-[#062B2F] text-[#E8F1EF]'
                      : 'text-[#101819] hover:bg-white/75'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#F2A63B]' : 'text-[#0E5960]'}`} />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-[#062B2F]/65 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name or note..."
                className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl text-sm bg-white border border-[#062B2F]/15 focus:border-[#6C5CE7] focus:outline-none"
              />
            </div>

            <div className="relative flex items-center">
              <ArrowUpDown className="w-4 h-4 text-[#062B2F] absolute left-3 pointer-events-none" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                aria-label="Sort perfumes"
                className="w-full sm:w-auto min-h-[44px] pl-9 pr-4 rounded-xl text-sm bg-white border border-[#062B2F]/15 text-[#101819] focus:border-[#6C5CE7] focus:outline-none cursor-pointer"
              >
                <option value="featured">Featured Order</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="name">Name: A to Z</option>
              </select>
            </div>
          </div>
        </div>

        {/* Notes & Price Filters */}
        <div className="space-y-3 pt-4 border-t border-[#062B2F]/10">
          <div className="flex flex-wrap items-center gap-1.5">
            {NOTE_FILTERS.map((note) => {
              const active = noteFilter === note.id;
              return (
                <button
                  key={note.id}
                  type="button"
                  onClick={() => setNoteFilter(note.id)}
                  className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#6C5CE7] text-white'
                      : 'bg-white text-[#101819] border border-[#062B2F]/12 hover:border-[#6C5CE7]'
                  }`}
                >
                  {note.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {PRICE_RANGES.map((band) => {
                const active = priceRange === band.id;
                return (
                  <button
                    key={band.id}
                    type="button"
                    onClick={() => setPriceRange(band.id)}
                    className={`min-h-[38px] px-3.5 rounded-xl text-xs font-mono cursor-pointer border transition-colors ${
                      active
                        ? 'bg-[#062B2F] text-[#E8F1EF] border-[#062B2F] font-semibold'
                        : 'bg-white border-[#062B2F]/15 text-[#101819] hover:border-[#062B2F]'
                    }`}
                  >
                    {band.label}
                  </button>
                );
              })}
            </div>

            {hasFilters && (
              <button
                type="button"
                onClick={resetAll}
                className="min-h-[38px] inline-flex items-center gap-1.5 text-xs font-semibold text-[#062B2F] hover:text-[#6C5CE7] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Filters</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Large Staggered Cards */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="rounded-3xl p-4 bg-white border border-[#062B2F]/10 space-y-4 animate-pulse"
            >
              <div className="aspect-[4/5] rounded-2xl bg-[#DCE8E5]" />
              <div className="h-6 w-2/3 bg-[#DCE8E5] rounded" />
              <div className="h-4 w-full bg-[#DCE8E5] rounded" />
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-3xl py-16 px-6 text-center space-y-4 bg-[#F5FAF9] border border-dashed border-[#062B2F]/25">
          <p className="font-serif text-3xl font-semibold text-[#101819]">
            No perfumes match your current filters.
          </p>
          <p className="text-base text-[#101819]/75">
            Try clearing a note or price range to browse all official ZYROG compositions.
          </p>
          <button
            type="button"
            onClick={resetAll}
            className="min-h-[44px] inline-flex items-center gap-2 px-6 rounded-xl bg-[#F2A63B] text-[#101819] text-xs font-semibold uppercase tracking-[0.14em] cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Reset Filters</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 pb-8 lg:pb-12">
          {filtered.map((product, idx) => (
            <div
              key={product.id}
              className={
                idx % 2 === 1
                  ? 'md:translate-y-6 lg:translate-y-0 ' + (idx % 3 === 1 ? 'lg:translate-y-10' : '')
                  : idx % 3 === 1
                  ? 'lg:translate-y-10'
                  : ''
              }
            >
              <SculpturalProductCard
                product={product}
                priorityImage={idx < 3}
                isWishlisted={wishlistIds.includes(product.id)}
                onToggleWishlist={onToggleWishlist}
                isCompared={compareIds.includes(product.id)}
                onToggleCompare={onToggleCompare}
                onNavigate={onNavigate}
                onAddToCart={onAddToCart}
                onQuickView={setQuickViewProduct}
              />
            </div>
          ))}
        </div>
      )}

      {compareIds.length > 0 && onOpenCompare && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 rounded-2xl bg-[#062B2F] text-[#E8F1EF] border border-[#F2A63B]/35 px-5 py-3 shadow-xl flex items-center gap-4">
          <span className="text-xs font-medium">{compareIds.length} selected to compare</span>
          <button
            type="button"
            onClick={onOpenCompare}
            className="min-h-[38px] px-4 rounded-xl bg-[#F2A63B] text-[#101819] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Scale className="w-3.5 h-3.5" />
            <span>Compare Now</span>
          </button>
        </div>
      )}

      <ProductQuickViewModal
        product={quickViewProduct}
        onClose={() => setQuickViewProduct(null)}
        onNavigate={onNavigate}
        onAddToCart={onAddToCart}
      />
    </div>
  );
};
