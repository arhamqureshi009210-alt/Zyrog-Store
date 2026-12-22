import React, { useState } from 'react';
import { motion } from 'motion/react';
import { StorefrontProduct } from '../../types/storefront';
import { resolveProductImageSet } from '../../utils/productAssets';

interface ProductVisualProps {
  product: StorefrontProduct;
  className?: string;
  imgClassName?: string;
  priority?: boolean;
  sizes?: string;
  layoutId?: string;
}

const CAP_GRADIENTS: Record<
  StorefrontProduct['capFinish'],
  { from: string; mid: string; to: string }
> = {
  gold: { from: '#9E6212', mid: '#F2A63B', to: '#B9781A' },
  obsidian: { from: '#041A1D', mid: '#0E5960', to: '#101819' },
  silver: { from: '#6E8280', mid: '#E8F1EF', to: '#9FB5B3' },
  ivory: { from: '#B8C9C6', mid: '#F4FAF8', to: '#DCE8E5' },
  bronze: { from: '#6B4414', mid: '#D48C32', to: '#8A5A1C' },
};

export const ProductVisual: React.FC<ProductVisualProps> = ({
  product,
  className = '',
  imgClassName = '',
  priority = false,
  sizes = '(max-width: 640px) 46vw, (max-width: 1024px) 32vw, 24vw',
  layoutId,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const imgSet = !imgFailed ? resolveProductImageSet(product.imageUrl) : null;

  const Wrapper = layoutId ? motion.div : 'div';
  const wrapperProps = layoutId
    ? { layoutId, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] as const } }
    : {};

  if (imgSet) {
    return (
      <Wrapper
        {...(wrapperProps as any)}
        className={`relative w-full h-full overflow-hidden bg-[#DCE8E5] ${className}`}
      >
        <img
          src={imgSet.src}
          srcSet={imgSet.srcSet !== imgSet.src ? imgSet.srcSet : undefined}
          sizes={imgSet.srcSet !== imgSet.src ? sizes : undefined}
          width={imgSet.width}
          height={imgSet.height}
          alt={`${product.name} — ZYROG extrait de parfum`}
          loading={priority ? 'eager' : 'lazy'}
          decoding={priority ? 'sync' : 'async'}
          fetchPriority={priority ? 'high' : 'auto'}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className={`w-full h-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.03] ${imgClassName}`}
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#062B2F]/20 via-transparent to-transparent" />
      </Wrapper>
    );
  }

  const cap = CAP_GRADIENTS[product.capFinish] || CAP_GRADIENTS.gold;
  const uid = product.id.replace(/[^a-zA-Z0-9_-]/g, '');
  const liquid = product.liquidColorHex || '#F2A63B';
  const accent = '#F2A63B';
  const notesLine = product.topNotes.slice(0, 2).join(' · ');

  return (
    <Wrapper
      {...(wrapperProps as any)}
      className={`relative w-full h-full overflow-hidden flex items-center justify-center bg-[#DCE8E5] ${className}`}
    >
      <div
        className="absolute inset-0 opacity-95"
        style={{
          background: `radial-gradient(circle at 50% 42%, ${liquid}30 0%, rgba(108, 92, 231, 0.08) 54%, transparent 72%), linear-gradient(180deg, rgba(255,255,255,0.25) 0%, rgba(6,43,47,0.1) 100%)`,
        }}
      />
      <div className="absolute inset-x-0 bottom-0 h-[24%] bg-gradient-to-t from-[#062B2F]/14 to-transparent" />
      <div className="absolute inset-x-6 bottom-[14%] h-px bg-[#062B2F]/12" />

      <svg
        viewBox="0 0 280 360"
        width={280}
        height={360}
        className="relative z-10 w-[76%] h-[82%] transition-transform duration-500 ease-out group-hover:-translate-y-1 group-hover:scale-[1.02]"
        aria-label={`${product.name} fragrance bottle`}
        role="img"
      >
        <defs>
          <linearGradient id={`cap-${uid}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor={cap.from} />
            <stop offset="38%" stopColor={cap.mid} />
            <stop offset="72%" stopColor={cap.to} />
            <stop offset="100%" stopColor={cap.from} />
          </linearGradient>
          <linearGradient id={`liq-${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={liquid} stopOpacity="0.92" />
            <stop offset="52%" stopColor={liquid} stopOpacity="0.72" />
            <stop offset="100%" stopColor="#062B2F" stopOpacity="0.88" />
          </linearGradient>
          <linearGradient id={`glass-${uid}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.52" />
            <stop offset="16%" stopColor="#ffffff" stopOpacity="0.08" />
            <stop offset="50%" stopColor="#ffffff" stopOpacity="0.02" />
            <stop offset="86%" stopColor="#ffffff" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0.46" />
          </linearGradient>
          <radialGradient id={`shadow-${uid}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#062B2F" stopOpacity="0.38" />
            <stop offset="100%" stopColor="#062B2F" stopOpacity="0" />
          </radialGradient>
        </defs>

        <ellipse cx="140" cy="316" rx="74" ry="12" fill={`url(#shadow-${uid})`} />
        <rect x="106" y="42" width="68" height="58" rx="6" fill={`url(#cap-${uid})`} />
        <rect x="106" y="92" width="68" height="4" fill="#062B2F" opacity="0.28" />
        <rect x="115" y="48" width="9" height="46" rx="2" fill="#ffffff" opacity="0.22" />
        <rect x="120" y="100" width="40" height="16" rx="2" fill={`url(#cap-${uid})`} />
        <rect x="114" y="114" width="52" height="7" rx="2" fill={accent} opacity="0.92" />

        <rect
          x="62"
          y="121"
          width="156"
          height="194"
          rx="16"
          fill="#E8F1EF"
          fillOpacity="0.25"
          stroke="#062B2F"
          strokeOpacity="0.22"
          strokeWidth="1.5"
        />

        <path
          d="M 66 286 L 214 286 L 214 298 Q 214 312 200 312 L 80 312 Q 66 312 66 298 Z"
          fill="#9FB5B3"
          fillOpacity="0.32"
        />

        <rect x="74" y="142" width="132" height="145" rx="9" fill={`url(#liq-${uid})`} />
        <line x1="76" y1="143" x2="204" y2="143" stroke="#ffffff" strokeOpacity="0.6" strokeWidth="1.2" />
        <line x1="140" y1="121" x2="140" y2="287" stroke="#ffffff" strokeOpacity="0.36" strokeWidth="1.5" />
        <rect x="62" y="121" width="156" height="194" rx="16" fill={`url(#glass-${uid})`} />
        <rect x="72" y="132" width="10" height="168" rx="4" fill="#ffffff" opacity="0.24" />

        <rect
          x="90"
          y="174"
          width="100"
          height="84"
          rx="3"
          fill="#062B2F"
          fillOpacity="0.96"
          stroke="#F2A63B"
          strokeOpacity="0.82"
          strokeWidth="1"
        />
        <text
          x="140"
          y="196"
          textAnchor="middle"
          fill="#F2A63B"
          fontFamily="Manrope, sans-serif"
          fontSize="8.5"
          fontWeight="700"
          letterSpacing="3.8"
        >
          ZYROG
        </text>
        <line x1="112" y1="204" x2="168" y2="204" stroke="#6C5CE7" strokeOpacity="0.7" strokeWidth="0.9" />
        <text
          x="140"
          y="224"
          textAnchor="middle"
          fill="#E8F1EF"
          fontFamily="Bodoni Moda, Georgia, serif"
          fontSize={product.name.length > 11 ? '12.5' : '15'}
          fontWeight="600"
          letterSpacing="1.2"
        >
          {product.name.toUpperCase()}
        </text>
        <text
          x="140"
          y="242"
          textAnchor="middle"
          fill="#9FB5B3"
          fontFamily="Manrope, sans-serif"
          fontSize="6.4"
          letterSpacing="1.1"
        >
          {notesLine.toUpperCase()}
        </text>
      </svg>
    </Wrapper>
  );
};
