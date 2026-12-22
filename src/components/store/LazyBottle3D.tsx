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
  isDark?: boolean;
  className?: string;
  showControls?: boolean;
  compact?: boolean;
  mistTrigger?: number;
  defaultOpen?: boolean;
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
 * Dynamically imports Three.js 3D bottle viewer only when explicitly activated on capable devices.
 * Automatically renders a crisp still photograph/flacon for slow connections, low-end devices, or reduced motion.
 */
export const LazyBottle3D: React.FC<LazyBottle3DProps> = ({
  product,
  selectedMl = 50,
  onSelectMl,
  isDark = false,
  className = '',
  showControls = true,
  compact = false,
  mistTrigger = 0,
  defaultOpen = false,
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
        <ProductVisual product={product} priority />
        {!fallbackOnly && (
          <button
            type="button"
            onClick={() => setActive3D(true)}
            className="absolute bottom-4 right-4 z-10 inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg bg-[#fffbfa]/95 dark:bg-[#19080e]/95 border border-[#590d22]/25 dark:border-[#ffccd5]/25 text-[#590d22] dark:text-[#fff0f3] text-xs font-semibold uppercase tracking-[0.12em] hover:bg-[#590d22] hover:text-white transition-colors cursor-pointer shadow-sm"
          >
            <Box className="w-4 h-4" />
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
            <ProductVisual product={product} priority />
            <div className="absolute inset-0 flex items-center justify-center bg-[#19080e]/35">
              <span className="px-4 py-2 rounded-lg bg-[#19080e] text-[#fff0f3] text-xs font-medium tracking-wider uppercase">
                Loading 3D Studio...
              </span>
            </div>
          </div>
        }
      >
        <ZyrogBottle3DLazy
          product={product}
          selectedMl={selectedMl}
          onSelectMl={onSelectMl}
          isDark={isDark}
          showControls={showControls}
          compact={compact}
          mistTrigger={mistTrigger}
        />
      </Suspense>
      <button
        type="button"
        onClick={() => setActive3D(false)}
        className="absolute top-3 right-3 z-20 inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-lg bg-[#fffbfa]/95 dark:bg-[#19080e]/95 border border-[#590d22]/20 dark:border-[#ffccd5]/20 text-[#1c1114] dark:text-[#fff0f3] text-xs font-medium hover:border-[#590d22] transition-colors cursor-pointer"
      >
        <Eye className="w-3.5 h-3.5" />
        <span>Studio Photo</span>
      </button>
    </div>
  );
};
