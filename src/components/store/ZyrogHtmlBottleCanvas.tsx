import React, { useEffect, useRef, useState } from 'react';
import { StorefrontProduct } from '../../types/storefront';
import { SharedBottleHandle, subscribeHtmlBottle } from './zyrogHtmlBottleShared';

interface ZyrogHtmlBottleCanvasProps {
  product: Pick<StorefrontProduct, 'name' | 'slug' | 'bottleAccentHex'>;
  className?: string;
  fallback: React.ReactNode;
}

/**
 * Lightweight 2D canvas surface fed by the single shared WebGL 3D bottle renderer.
 * Displays `fallback` until the first labeled 3D frame is drawn (or if WebGL is unavailable).
 */
export const ZyrogHtmlBottleCanvas: React.FC<ZyrogHtmlBottleCanvasProps> = ({
  product,
  className = '',
  fallback,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const handleRef = useRef<SharedBottleHandle | null>(null);
  const [hasFrame, setHasFrame] = useState(false);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  const productName = product.name;
  const productSlug = product.slug;
  const bottleAccentHex = product.bottleAccentHex;

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    let disposed = false;

    const syncCanvasSize = (width: number, height: number) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const nextW = Math.max(120, Math.round(width * dpr));
      const nextH = Math.max(150, Math.round(height * dpr));
      if (canvas.width !== nextW || canvas.height !== nextH) {
        canvas.width = nextW;
        canvas.height = nextH;
      }
    };

    const rect = container.getBoundingClientRect();
    syncCanvasSize(rect.width || 320, rect.height || 400);

    const handle = subscribeHtmlBottle({
      canvas,
      product: { name: productName, slug: productSlug, bottleAccentHex },
      visible: true,
      onFirstFrame: () => {
        if (!disposed) setHasFrame(true);
      },
      onUnavailable: () => {
        if (!disposed) setWebglUnavailable(true);
      },
    });
    handleRef.current = handle;

    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        handle.update({ visible: Boolean(entry?.isIntersecting) });
      },
      { rootMargin: '160px 0px', threshold: 0.01 }
    );
    io.observe(container);

    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      syncCanvasSize(entry.contentRect.width, entry.contentRect.height);
    });
    ro.observe(container);

    return () => {
      disposed = true;
      io.disconnect();
      ro.disconnect();
      handle.dispose();
      handleRef.current = null;
    };
  }, []);

  const prevKeyRef = useRef(`${productName}|${productSlug}|${bottleAccentHex || ''}`);
  useEffect(() => {
    const nextKey = `${productName}|${productSlug}|${bottleAccentHex || ''}`;
    if (prevKeyRef.current === nextKey) return;
    prevKeyRef.current = nextKey;
    setHasFrame(false);
    handleRef.current?.update({
      product: { name: productName, slug: productSlug, bottleAccentHex },
    });
  }, [productName, productSlug, bottleAccentHex]);

  return (
    <div ref={containerRef} className={`relative w-full h-full ${className}`}>
      {(!hasFrame || webglUnavailable) && (
        <div className="absolute inset-0 flex items-center justify-center">{fallback}</div>
      )}
      {!webglUnavailable && (
        <canvas
          ref={canvasRef}
          aria-label={`${product.name} — 3D ZYROG bottle`}
          className={`relative z-10 w-full h-full block pointer-events-none select-none transition-opacity duration-300 ${
            hasFrame ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}
    </div>
  );
};
