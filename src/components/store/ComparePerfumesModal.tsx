import React, { useEffect } from 'react';
import { X, Trash2, Sparkles, ArrowRight } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { StorefrontProduct } from '../../types/storefront';
import { getEnrichedMeta } from '../../utils/fragranceCopy';
import { ProductVisual } from './ProductVisual';
import PerfumeButton from './PerfumeButton';

interface ComparePerfumesModalProps {
  isOpen: boolean;
  onClose: () => void;
  products: StorefrontProduct[];
  onToggleCompare: (id: string) => void;
  onClearCompare: () => void;
  onNavigate: (path: string) => void;
  onAddToCart: (product: StorefrontProduct, ml: number, qty?: number) => void;
}

export const ComparePerfumesModal: React.FC<ComparePerfumesModalProps> = ({
  isOpen,
  onClose,
  products,
  onToggleCompare,
  onClearCompare,
  onNavigate,
  onAddToCart,
}) => {
  const reduced = useReducedMotion();

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Compare perfumes"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduced ? 0 : 0.2 }}
            onClick={onClose}
            className="absolute inset-0 bg-[#062B2F]/65 backdrop-blur-xs"
          />

          <motion.div
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.98 }}
            transition={{ duration: reduced ? 0 : 0.24 }}
            className="relative w-full max-w-5xl max-h-[90vh] overflow-y-auto rounded-3xl bg-[#E8F1EF] border border-[#062B2F]/18 shadow-2xl"
          >
            <div className="sticky top-0 z-10 bg-[#062B2F] text-[#E8F1EF] px-5 sm:px-7 py-4 flex items-center justify-between gap-4 border-b border-[#F2A63B]/20">
              <div>
                <p className="text-xs font-mono uppercase tracking-[0.18em] text-[#F2A63B]">
                  Side-by-Side Comparison
                </p>
                <h2 className="font-serif text-2xl font-semibold text-white">
                  Compare Perfumes ({products.length}/3)
                </h2>
              </div>
              <div className="flex items-center gap-2">
                {products.length > 0 && (
                  <button
                    type="button"
                    onClick={onClearCompare}
                    className="min-h-[40px] px-3 rounded-lg bg-[#0A373C] hover:bg-[#0E5960] text-xs font-medium text-[#E8F1EF] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Clear</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close compare modal"
                  className="w-10 h-10 rounded-full bg-[#0A373C] hover:bg-[#F2A63B] hover:text-[#101819] flex items-center justify-center cursor-pointer transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {products.length === 0 ? (
              <div className="p-12 text-center space-y-4">
                <p className="font-serif text-2xl font-semibold text-[#101819]">
                  No perfumes selected to compare
                </p>
                <p className="text-base text-[#101819]/75">
                  Tap the balance icon on up to 3 perfumes in the catalog to inspect their notes, prices, and bottle sizes side by side.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onNavigate('/shop');
                  }}
                  className="min-h-[44px] px-6 rounded-xl bg-[#F2A63B] text-[#101819] text-xs font-semibold uppercase tracking-[0.14em] inline-flex items-center gap-2 cursor-pointer"
                >
                  <span>Browse Catalog</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="p-4 sm:p-7 grid grid-cols-1 md:grid-cols-3 gap-4">
                {products.map((prod) => {
                  const meta = getEnrichedMeta(prod);
                  const bestSize =
                    prod.sizes.find((s) => s.ml === 30 && s.isAvailable !== false) ||
                    prod.sizes.find((s) => s.isAvailable !== false) ||
                    prod.sizes[0];
                  const lowPrice = prod.sizes.length
                    ? Math.min(...prod.sizes.map((s) => s.price))
                    : 0;

                  return (
                    <article
                      key={prod.id}
                      className="rounded-2xl bg-white border border-[#062B2F]/12 p-5 flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-4">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="text-xs font-mono uppercase tracking-[0.14em] text-[#0E5960] font-semibold">
                              {meta.scentFamily}
                            </span>
                            <h3 className="font-serif text-2xl font-semibold text-[#101819]">
                              {prod.name}
                            </h3>
                          </div>
                          <button
                            type="button"
                            onClick={() => onToggleCompare(prod.id)}
                            aria-label={`Remove ${prod.name} from compare`}
                            className="w-8 h-8 rounded-lg bg-[#E8F1EF] hover:bg-[#062B2F] hover:text-[#E8F1EF] text-[#062B2F] flex items-center justify-center cursor-pointer transition-colors"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>

                        <div
                          onClick={() => {
                            onClose();
                            onNavigate(`/product/${prod.slug}`);
                          }}
                          className="aspect-[4/3] rounded-xl overflow-hidden bg-[#DCE8E5] cursor-pointer"
                        >
                          <ProductVisual product={prod} className="w-full h-full" />
                        </div>

                        <div className="space-y-2.5 text-sm">
                          <div>
                            <p className="text-xs font-mono uppercase tracking-wider text-[#0E5960]">
                              Occasion &amp; Time
                            </p>
                            <p className="font-medium text-[#101819]">
                              {meta.occasion} · {meta.bestTime}
                            </p>
                          </div>

                          <div>
                            <p className="text-xs font-mono uppercase tracking-wider text-[#0E5960]">
                              Intensity
                            </p>
                            <div className="flex items-center gap-1 mt-1">
                              {[1, 2, 3, 4, 5].map((lv) => (
                                <span
                                  key={lv}
                                  className={`h-2 flex-1 rounded-full ${
                                    lv <= meta.intensityLevel ? 'bg-[#F2A63B]' : 'bg-[#E8F1EF]'
                                  }`}
                                />
                              ))}
                            </div>
                          </div>

                          <div>
                            <p className="text-xs font-mono uppercase tracking-wider text-[#0E5960]">
                              Top Notes
                            </p>
                            <p className="text-[#101819]/85">{prod.topNotes.join(', ')}</p>
                          </div>

                          <div>
                            <p className="text-xs font-mono uppercase tracking-wider text-[#0E5960]">
                              Base Notes
                            </p>
                            <p className="text-[#101819]/85">{prod.baseNotes.join(', ')}</p>
                          </div>

                          <div className="pt-2 border-t border-[#062B2F]/10 flex items-baseline justify-between">
                            <span className="text-xs font-mono uppercase text-[#101819]/65">
                              From
                            </span>
                            <span className="text-lg font-mono font-bold text-[#062B2F] tabular-nums">
                              Rs. {lowPrice.toLocaleString()}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2">
                        {bestSize && (
                          <PerfumeButton
                            compact
                            label={`Add ${bestSize.ml}ML`}
                            disabled={!prod.isAvailable}
                            onClick={() => onAddToCart(prod, bestSize.ml, 1)}
                          />
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onNavigate(`/product/${prod.slug}`);
                          }}
                          className="min-h-[44px] px-3 rounded-xl border border-[#062B2F]/20 text-xs font-semibold text-[#062B2F] hover:bg-[#E8F1EF] cursor-pointer inline-flex items-center gap-1"
                        >
                          <Sparkles className="w-3.5 h-3.5 text-[#6C5CE7]" />
                          <span>Open</span>
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
