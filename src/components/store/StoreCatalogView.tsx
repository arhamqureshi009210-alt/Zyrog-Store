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
} from 'lucide-react';
import { StorefrontProduct, PerfumeCollectionType } from '../../types/storefront';
import { getEnrichedMeta, NOTE_FILTERS } from '../../utils/fragranceCopy';
import { SculpturalProductCard } from './SculpturalProductCard';
import { ProductQuickViewModal } from './ProductQuickViewModal';

interface StoreCatalogViewProps {
  products: StorefrontProduct[];
  initialFilter?: string;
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
    label: 'All Extraits',
    title: 'The Complete Collection',
    subtitle: 'Eight official ZYROG compositions crafted for depth, clarity, and lasting projection.',
    Icon: Sparkles,
  },
  {
    id: 'signature',
    label: 'Signature Icons',
    title: 'Signature Perfumes',
    subtitle: 'Our defining house creations bridging luminous citrus woods and bold spiced leather.',
    Icon: Crown,
  },
  {
    id: 'men',
    label: 'Men',
    title: "Men's Collection",
    subtitle: 'Tailored woody and aromatic blends built for presence from boardroom to evening.',
    Icon: User,
  },
  {
    id: 'women',
    label: 'Women',
    title: "Women's Collection",
    subtitle: 'Luminous berries, dark patchouli, and warm brown sugar balanced in refined harmony.',
    Icon: Flower2,
  },
  {
    id: 'unisex',
    label: 'Unisex',
    title: 'Unisex & Evening Editions',
    subtitle: 'Versatile modern extraits layered with citrus, caramel, warm spices, and musk.',
    Icon: Droplets,
  },
];

export const StoreCatalogView: React.FC<StoreCatalogViewProps> = ({
  products,
  initialFilter,
  onNavigate,
  onAddToCart,
}) => {
  const [filter, setFilter] = useState<'all' | PerfumeCollectionType>(() => {
    if (initialFilter && ['signature', 'men', 'women', 'unisex'].includes(initialFilter)) {
      return initialFilter as PerfumeCollectionType;
    }
    return 'all';
  });
  const [noteFilter, setNoteFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc' | 'name'>('featured');
  const [search, setSearch] = useState('');
  const [quickViewProduct, setQuickViewProduct] = useState<StorefrontProduct | null>(null);

  useEffect(() => {
    if (initialFilter && ['signature', 'men', 'women', 'unisex'].includes(initialFilter)) {
      setFilter(initialFilter as PerfumeCollectionType);
    } else if (!initialFilter) {
      setFilter('all');
    }
  }, [initialFilter]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = products.filter((p) => {
      if (filter !== 'all' && p.collectionType !== filter) return false;
      const meta = getEnrichedMeta(p);
      if (noteFilter !== 'all') {
        const noteBlob = [...p.topNotes, ...p.baseNotes, ...meta.moodTags].join(' ').toLowerCase();
        if (!noteBlob.includes(noteFilter)) return false;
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
  }, [products, filter, noteFilter, sortBy, search]);

  const activeMeta = FILTERS.find((f) => f.id === filter) || FILTERS[0];
  const hasFilters = filter !== 'all' || noteFilter !== 'all' || search.trim() !== '';

  return (
    <div className="max-w-7xl mx-auto px-5 md:px-10 py-12 md:py-16 space-y-10">
      {/* Sculptural Filter & Editorial Header Panel */}
      <header className="rounded-[2rem] bg-[#fff0f3] dark:bg-[#19070d] border border-[#590d22]/10 dark:border-[#ffccd5]/10 p-6 sm:p-10 space-y-7">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <p className="text-[11px] font-mono uppercase tracking-[0.26em] text-[#a4133c] dark:text-[#ff8fa3]">
              ZYROG Fragrance Archive
            </p>
            <h1 className="font-serif text-4xl sm:text-5xl font-medium tracking-tight text-[#2b0b15] dark:text-[#fff0f3]">
              {activeMeta.title}
            </h1>
            <p className="text-sm text-[#590d22]/75 dark:text-[#ffccd5]/75">
              {activeMeta.subtitle}
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-[#800f2f] dark:text-[#ffb3c1]">
            {filtered.length} {filtered.length === 1 ? 'creation' : 'creations'}
          </span>
        </div>

        {/* Category Tabs + Search & Sort */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl bg-white dark:bg-[#240b14] border border-[#590d22]/10 dark:border-[#ffccd5]/10">
            {FILTERS.map(({ id, label, Icon }) => {
              const active = filter === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setFilter(id)}
                  className={`px-3.5 py-2 rounded-xl text-[11px] font-medium whitespace-nowrap transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                    active
                      ? 'bg-[#590d22] text-[#fff0f3] dark:bg-[#a4133c] font-semibold shadow-sm'
                      : 'text-[#590d22]/75 dark:text-[#ffccd5]/75 hover:bg-[#fff0f3] dark:hover:bg-[#35111d]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-[#a4133c] dark:text-[#ff8fa3] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search scent, family, or note..."
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl text-xs bg-white dark:bg-[#240b14] border border-[#590d22]/12 dark:border-[#ffccd5]/12 focus:border-[#a4133c] dark:focus:border-[#ff8fa3] focus:outline-none"
              />
            </div>

            <div className="relative flex items-center">
              <ArrowUpDown className="w-3.5 h-3.5 text-[#a4133c] dark:text-[#ff8fa3] absolute left-3 pointer-events-none" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                aria-label="Sort perfumes"
                className="w-full sm:w-auto pl-9 pr-4 py-2.5 rounded-xl text-xs bg-white dark:bg-[#240b14] border border-[#590d22]/12 dark:border-[#ffccd5]/12 text-[#2b0b15] dark:text-[#fff0f3] focus:border-[#a4133c] focus:outline-none cursor-pointer"
              >
                <option value="featured">Featured Order</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="name">Name: A to Z</option>
              </select>
            </div>
          </div>
        </div>

        {/* Olfactory Note Filter Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#590d22]/10 dark:border-[#ffccd5]/10">
          <div className="flex flex-wrap items-center gap-1.5">
            {NOTE_FILTERS.map((note) => {
              const active = noteFilter === note.id;
              return (
                <button
                  key={note.id}
                  type="button"
                  onClick={() => setNoteFilter(note.id)}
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

          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setFilter('all');
                setNoteFilter('all');
                setSearch('');
              }}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#a4133c] dark:text-[#ff8fa3] hover:underline cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset All Filters</span>
            </button>
          )}
        </div>
      </header>

      {filtered.length === 0 ? (
        <div className="rounded-3xl py-20 text-center space-y-4 border border-dashed border-[#590d22]/20 dark:border-[#ffccd5]/20">
          <p className="font-serif text-3xl text-[#2b0b15] dark:text-[#fff0f3]">
            No fragrances match your selection.
          </p>
          <button
            type="button"
            onClick={() => {
              setFilter('all');
              setNoteFilter('all');
              setSearch('');
            }}
            className="inline-flex items-center gap-1.5 px-6 py-3 rounded-xl bg-[#590d22] text-[#fff0f3] dark:bg-[#a4133c] text-xs font-semibold uppercase tracking-[0.16em] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>View All Perfumes</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {filtered.map((product) => (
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

      <ProductQuickViewModal
        product={quickViewProduct}
        onClose={() => setQuickViewProduct(null)}
        onNavigate={onNavigate}
        onAddToCart={onAddToCart}
      />
    </div>
  );
};
