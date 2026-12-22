import React, { useState } from 'react';
import { StorefrontProduct } from '../../types/storefront';
import { resolveProductImage } from '../../utils/productAssets';

interface ProductVisualProps {
  product: StorefrontProduct;
  className?: string;
  imgClassName?: string;
  priority?: boolean;
}

const CAP_GRADIENTS: Record<StorefrontProduct['capFinish'], { from: string; mid: string; to: string }> = {
  gold: { from: '#6e5220', mid: '#e5c16c', to: '#8b6829' },
  obsidian: { from: '#590d22', mid: '#2f323d', to: '#111216' },
  silver: { from: '#6b7280', mid: '#f3f4f6', to: '#9ca3af' },
  ivory: { from: '#b6a994', mid: '#f8f4ec', to: '#d4cab8' },
  bronze: { from: '#4d2c19', mid: '#b8764b', to: '#693d22' },
};

/**
 * Renders either the real studio photograph (bundled Vite asset / uploaded image / URL)
 * or a bespoke luxury architectural flacon illustration tuned to the fragrance's exact
 * liquid color, accent metal, and cap finish (for 9PM Dark, Khamrah, Wanted, or custom items).
 */
export const ProductVisual: React.FC<ProductVisualProps> = ({
  product,
  className = '',
  imgClassName = '',
  priority = false,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const resolvedSrc = !imgFailed ? resolveProductImage(product.imageUrl) : null;

  if (resolvedSrc) {
    return (
      <div className={`relative w-full h-full overflow-hidden bg-[#111114] dark:bg-[#0b0b0f] ${className}`}>
        <img
          src={resolvedSrc}
          alt={product.name}
          loading={priority ? 'eager' : 'lazy'}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className={`w-full h-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-105 ${imgClassName}`}
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-transparent" />
      </div>
    );
  }

  const cap = CAP_GRADIENTS[product.capFinish] || CAP_GRADIENTS.gold;
  const uid = product.id.replace(/[^a-zA-Z0-9_-]/g, '');
  const liquid = product.liquidColorHex || '#b67d39';
  const accent = product.bottleAccentHex || '#ff8fa3';
  const notesLine = product.topNotes.slice(0, 2).join(' · ');

  return (
    <div
      className={`relative w-full h-full overflow-hidden flex items-center justify-center bg-[#f3efe8] dark:bg-[#0f0f13] ${className}`}
    >
      <div
        className="absolute inset-0 opacity-90 dark:opacity-100"
        style={{
          background: `radial-gradient(circle at 50% 42%, ${liquid}33 0%, transparent 62%), linear-gradient(180deg, rgba(255,255,255,0.03) 0%, rgba(0,0,0,0.18) 100%)`,
        }}
      />
      <div className="absolute inset-x-0 bottom-0 h-[28%] bg-gradient-to-t from-black/15 dark:from-black/65 to-transparent" />
      <div className="absolute inset-x-6 bottom-[14%] h-px bg-black/10 dark:bg-white/10" />

      <svg
        viewBox="0 0 280 360"
        className="relative z-10 w-[78%] h-[82%] transition-transform duration-700 ease-out group-hover:-translate-y-1 group-hover:scale-[1.03]"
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
            <stop offset="100%" stopColor="#0e0c0a" stopOpacity="0.92" />
          </linearGradient>
          <linearGradient id={`glass-${uid}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.48" />
            <stop offset="16%" stopColor="#ffffff" stopOpacity="0.06" />
            <stop offset="50%" stopColor="#ffffff" stopOpacity="0.02" />
            <stop offset="86%" stopColor="#ffffff" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0.44" />
          </linearGradient>
          <radialGradient id={`shadow-${uid}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#000000" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Ground contact shadow */}
        <ellipse cx="140" cy="316" rx="74" ry="12" fill={`url(#shadow-${uid})`} />

        {/* Architectural cap */}
        <rect x="106" y="42" width="68" height="58" rx="6" fill={`url(#cap-${uid})`} />
        <rect x="106" y="92" width="68" height="4" fill="#000000" opacity="0.24" />
        <rect x="115" y="48" width="9" height="46" rx="2" fill="#ffffff" opacity="0.18" />

        {/* Stepped collar & atomizer neck */}
        <rect x="120" y="100" width="40" height="16" rx="2" fill={`url(#cap-${uid})`} />
        <rect x="114" y="114" width="52" height="7" rx="2" fill={accent} opacity="0.88" />

        {/* Outer heavy glass flacon */}
        <rect
          x="62"
          y="121"
          width="156"
          height="194"
          rx="16"
          fill="#ffffff"
          fillOpacity="0.08"
          stroke={accent}
          strokeOpacity="0.42"
          strokeWidth="1.5"
        />

        {/* Thick glass base prism */}
        <path
          d="M 66 286 L 214 286 L 214 298 Q 214 312 200 312 L 80 312 Q 66 312 66 298 Z"
          fill="#d9d2c7"
          fillOpacity="0.26"
        />

        {/* Inner tinted perfume oil */}
        <rect x="74" y="142" width="132" height="145" rx="9" fill={`url(#liq-${uid})`} />

        {/* Meniscus highlight line */}
        <line x1="76" y1="143" x2="204" y2="143" stroke="#ffffff" strokeOpacity="0.55" strokeWidth="1.2" />

        {/* Fine dip tube */}
        <line x1="140" y1="121" x2="140" y2="287" stroke="#ffffff" strokeOpacity="0.34" strokeWidth="1.5" />

        {/* Glass reflection overlays */}
        <rect x="62" y="121" width="156" height="194" rx="16" fill={`url(#glass-${uid})`} />
        <rect x="72" y="132" width="10" height="168" rx="4" fill="#ffffff" opacity="0.2" />

        {/* Atelier recessed label plaque */}
        <rect
          x="90"
          y="174"
          width="100"
          height="84"
          rx="3"
          fill="#101013"
          fillOpacity="0.92"
          stroke={accent}
          strokeOpacity="0.72"
          strokeWidth="1"
        />
        <text
          x="140"
          y="196"
          textAnchor="middle"
          fill={accent}
          fontFamily="Plus Jakarta Sans, sans-serif"
          fontSize="8.5"
          fontWeight="600"
          letterSpacing="3.8"
        >
          ZYROG
        </text>
        <line x1="112" y1="204" x2="168" y2="204" stroke={accent} strokeOpacity="0.45" strokeWidth="0.7" />
        <text
          x="140"
          y="224"
          textAnchor="middle"
          fill="#fff0f3"
          fontFamily="Cormorant Garamond, Georgia, serif"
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
          fill="#c4bcb0"
          fontFamily="Plus Jakarta Sans, sans-serif"
          fontSize="6.4"
          letterSpacing="1.1"
        >
          {notesLine.toUpperCase()}
        </text>
      </svg>
    </div>
  );
};
