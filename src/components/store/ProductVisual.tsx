import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { StorefrontProduct } from '../../types/storefront';
import {
  isLegacyBundledBottleAsset,
  resolveOfficialBottleCutout,
  resolveProductImageSet,
} from '../../utils/productAssets';
import { ZyrogCapStickerBadge } from './ZyrogCapStickerBadge';
import { ZyrogHtmlBottleCanvas } from './ZyrogHtmlBottleCanvas';

interface ProductVisualProps {
  product: StorefrontProduct;
  className?: string;
  imgClassName?: string;
  priority?: boolean;
  sizes?: string;
  layoutId?: string;
  showCapSticker?: boolean;
  animateSwing?: boolean;
}

export const ProductVisual: React.FC<ProductVisualProps> = ({
  product,
  className = '',
  imgClassName = '',
  priority = false,
  sizes = '(max-width: 640px) 46vw, (max-width: 1024px) 32vw, 24vw',
  layoutId,
  showCapSticker = false,
  animateSwing = false,
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  const officialCutout = useMemo(
    () => resolveOfficialBottleCutout(product.name, product.slug),
    [product.name, product.slug]
  );

  const hasCustomUploadedImage =
    Boolean(product.imageUrl) && !isLegacyBundledBottleAsset(product.imageUrl);

  const customImgSet =
    hasCustomUploadedImage && !imgFailed ? resolveProductImageSet(product.imageUrl) : null;

  const Wrapper = layoutId ? motion.div : 'div';
  const wrapperProps = layoutId
    ? { layoutId, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] as const } }
    : {};

  // 1. Admin-uploaded custom photography takes precedence over defaults
  if (customImgSet) {
    return (
      <Wrapper
        {...(wrapperProps as any)}
        className={`relative w-full h-full overflow-hidden bg-[#F5EDE2] ${className}`}
      >
        <img
          src={customImgSet.src}
          srcSet={customImgSet.srcSet !== customImgSet.src ? customImgSet.srcSet : undefined}
          sizes={customImgSet.srcSet !== customImgSet.src ? sizes : undefined}
          width={customImgSet.width}
          height={customImgSet.height}
          alt={`${product.name} — ZYROG extrait de parfum`}
          loading={priority ? 'eager' : 'lazy'}
          decoding={priority ? 'sync' : 'async'}
          fetchPriority={priority ? 'high' : 'auto'}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className={`w-full h-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.03] ${imgClassName}`}
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#062B2F]/18 via-transparent to-transparent" />
        {showCapSticker && (
          <div className="pointer-events-none absolute top-2.5 right-2.5 z-10">
            <ZyrogCapStickerBadge product={product} className="w-10 h-10 sm:w-11 sm:h-11" />
          </div>
        )}
      </Wrapper>
    );
  }

  const accent = product.liquidColorHex || '#C9A461';
  const uid = product.id.replace(/[^a-zA-Z0-9_-]/g, '');
  const upperName = product.name.trim().toUpperCase();
  const labelBg = /^#[0-9a-fA-F]{6}$/.test(product.bottleAccentHex || '')
    ? product.bottleAccentHex
    : '#1F3024';

  const staticBottleFallback =
    officialCutout && !imgFailed ? (
      <div className="relative z-10 flex items-center justify-center w-full h-full p-[9%] pb-[11%]">
        <img
          src={officialCutout}
          alt={`${product.name} — ZYROG 50ML extrait de parfum`}
          loading={priority ? 'eager' : 'lazy'}
          decoding={priority ? 'sync' : 'async'}
          fetchPriority={priority ? 'high' : 'auto'}
          onError={() => setImgFailed(true)}
          draggable={false}
          className={`h-full w-auto max-h-full max-w-full object-contain object-center select-none pointer-events-none drop-shadow-[0_12px_18px_rgba(24,18,12,0.18)] ${imgClassName}`}
        />
      </div>
    ) : (
      <div className="relative z-10 w-full h-full flex items-center justify-center">
        <svg
          viewBox="0 0 280 360"
          width={280}
          height={360}
          className="w-[74%] h-[82%]"
          aria-label={`${product.name} fragrance bottle`}
          role="img"
        >
          <defs>
            <linearGradient id={`darkglass-${uid}`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#14161A" />
              <stop offset="28%" stopColor="#2D313A" />
              <stop offset="55%" stopColor="#14161A" />
              <stop offset="100%" stopColor="#090A0D" />
            </linearGradient>
            <linearGradient id={`capblk-${uid}`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#050608" />
              <stop offset="36%" stopColor="#2E323B" />
              <stop offset="72%" stopColor="#0C0E12" />
              <stop offset="100%" stopColor="#040507" />
            </linearGradient>
          </defs>

          <rect x="108" y="34" width="64" height="20" rx="3" fill={`url(#capblk-${uid})`} />
          <rect x="114" y="54" width="52" height="12" rx="2" fill={`url(#capblk-${uid})`} />
          <rect x="106" y="66" width="68" height="16" rx="2" fill={`url(#capblk-${uid})`} />
          <rect x="112" y="82" width="56" height="24" rx="2" fill={`url(#capblk-${uid})`} />
          <rect x="104" y="106" width="72" height="10" rx="3" fill={`url(#capblk-${uid})`} />

          <path
            d="M 114 116 Q 76 122 74 146 L 74 298 Q 74 316 92 318 L 188 318 Q 206 316 206 298 L 206 146 Q 204 122 166 116 Z"
            fill={`url(#darkglass-${uid})`}
          />
          <rect x="74" y="158" width="132" height="128" rx="2" fill={labelBg} />
          <line x1="74" y1="166" x2="206" y2="166" stroke="#DFC487" strokeWidth="0.9" strokeOpacity="0.85" />
          <line x1="74" y1="278" x2="206" y2="278" stroke="#DFC487" strokeWidth="0.9" strokeOpacity="0.85" />
          <text
            x="140"
            y="214"
            textAnchor="middle"
            fill="#DFC487"
            fontFamily="Bodoni Moda, Georgia, serif"
            fontSize="20"
            fontWeight="600"
            letterSpacing="2"
          >
            ZYROG
          </text>
          <polygon points="140,232 143,235 140,238 137,235" fill="#DFC487" />
          <line x1="94" y1="235" x2="131" y2="235" stroke="#DFC487" strokeWidth="0.8" />
          <line x1="149" y1="235" x2="186" y2="235" stroke="#DFC487" strokeWidth="0.8" />
          <text
            x="140"
            y="260"
            textAnchor="middle"
            fill="#DFC487"
            fontFamily="Manrope, sans-serif"
            fontSize={upperName.length > 12 ? '9.5' : '11.5'}
            fontWeight="600"
            letterSpacing="2.2"
          >
            {upperName.slice(0, 18)}
          </text>
        </svg>
      </div>
    );

  // 2. Shared studio stage with the exact 3D HTML bottle on animated catalog/showcase cards
  return (
    <Wrapper
      {...(wrapperProps as any)}
      className={`relative w-full h-full overflow-hidden flex items-center justify-center bg-[#F5EDE2] ${className}`}
    >
      {/* Warm editorial studio backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 50% 42%, #FFFBF5 0%, #F5EDE2 58%, #E7DACA 100%)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-35"
        style={{
          background: `radial-gradient(circle at 50% 56%, ${accent}33 0%, transparent 62%)`,
        }}
      />
      {/* Subtle fine gold frame border echo */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-2.5 rounded-xl border border-[#B89C5F]/22"
      />

      {/* Grounded studio plinth shadow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-[8%] left-1/2 -translate-x-1/2 w-[50%] h-[5.5%] rounded-full"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(24,18,12,0.3) 0%, rgba(24,18,12,0.11) 52%, transparent 78%)',
        }}
      />

      {showCapSticker && (
        <div className="pointer-events-none absolute top-2.5 right-2.5 z-20">
          <ZyrogCapStickerBadge product={product} className="w-10 h-10 sm:w-11 sm:h-11" />
        </div>
      )}

      {animateSwing ? (
        <ZyrogHtmlBottleCanvas
          product={product}
          className="z-10"
          fallback={staticBottleFallback}
        />
      ) : (
        staticBottleFallback
      )}
    </Wrapper>
  );
};
