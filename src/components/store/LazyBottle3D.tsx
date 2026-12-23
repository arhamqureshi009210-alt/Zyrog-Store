import React, { Suspense, lazy, useEffect, useState } from 'react';
import { Box, Eye } from 'lucide-react';
import { StorefrontProduct } from '../../types/storefront';
import { ProductVisual } from './ProductVisual';

const ZyrogBottle3DLazy = lazy(() =>
  import('./ZyrogBottle3D').then((m) => ({ default: m.ZyrogBottle3D }))
);

interface LazyBottle3DProps {
  product: StorefrontProduct;
  selectedMl?: number;
  onSelectMl?: (ml: number) => void;
  className?: string;
  showControls?: boolean;
  compact?: boolean;
  mistTrigger?: number;
  defaultOpen?: boolean;
  layoutId?: string;
}

export function shouldUseStillFallback(): boolean {
  if (typeof window === 'undefined') return true;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return true;
  const nav = navigator as any;
  if (nav?.connection?.saveData) return true;
  if (typeof nav?.hardwareConcurrency === 'number' && nav.hardwareConcurrency <= 2) return true;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
  } catch {
    return true;
  }
  return false;
}

/**
 * Dynamically imports Three.js 3D bottle viewer only when activated on capable devices.
 * Automatically renders a crisp still photograph/flacon for slow connections, low-end devices, or reduced motion.
 */
export const LazyBottle3D: React.FC<LazyBottle3DProps> = ({
  product,
  selectedMl = 50,
  onSelectMl,
  className = '',
  showControls = true,
  compact = false,
  mistTrigger = 0,
  defaultOpen = false,
  layoutId,
}) => {
  const [fallbackOnly, setFallbackOnly] = useState(true);
  const [active3D, setActive3D] = useState(false);

  useEffect(() => {
    const isRestricted = shouldUseStillFallback();
    setFallbackOnly(isRestricted);
    if (defaultOpen && !isRestricted) {
      setActive3D(true);
    }
  }, [defaultOpen]);

  if (!active3D || fallbackOnly) {
    return (
      <div className={`relative w-full h-full overflow-hidden group ${className}`}>
        <ProductVisual product={product} priority layoutId={layoutId} animateSwing showCapSticker={false} />
        {!fallbackOnly && (
          <button
            type="button"
            onClick={() => setActive3D(true)}
            className="absolute bottom-4 right-4 z-10 inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-[#062B2F]/92 border border-[#F2A63B]/50 text-[#E8F1EF] text-xs font-semibold uppercase tracking-[0.12em] hover:bg-[#F2A63B] hover:text-[#101819] transition-colors cursor-pointer shadow-sm"
          >
            <Box className="w-4 h-4 text-[#F2A63B] group-hover:text-current" />
            <span>Inspect in 3D</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div className={`relative w-full h-full ${className}`}>
      <Suspense
        fallback={
          <div className="relative w-full h-full">
            <ProductVisual product={product} priority layoutId={layoutId} animateSwing showCapSticker={false} />
            <div className="absolute inset-0 flex items-center justify-center bg-[#062B2F]/55">
              <span className="px-4 py-2 rounded-xl bg-[#062B2F] border border-[#E8F1EF]/20 text-[#E8F1EF] text-xs font-medium tracking-wider uppercase">
                Loading 3D Flacon...
              </span>
            </div>
          </div>
        }
      >
        <ZyrogBottle3DLazy
          product={product}
          selectedMl={selectedMl}
          onSelectMl={onSelectMl}
          showControls={showControls}
          compact={compact}
          mistTrigger={mistTrigger}
        />
      </Suspense>
      <button
        type="button"
        onClick={() => setActive3D(false)}
        className="absolute top-3 right-3 z-20 inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl bg-[#E8F1EF]/95 border border-[#062B2F]/20 text-[#062B2F] text-xs font-semibold hover:bg-[#F2A63B] hover:text-[#101819] transition-colors cursor-pointer"
      >
        <Eye className="w-3.5 h-3.5" />
        <span>Studio Photo</span>
      </button>
    </div>
  );
};
