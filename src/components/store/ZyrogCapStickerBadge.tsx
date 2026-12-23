import React from 'react';
import { StorefrontProduct } from '../../types/storefront';

export interface StickerTheme {
  id: string;
  label: string;
  bg: string;
  ink: string;
  border: string;
}

export const STICKER_THEMES: Record<string, StickerTheme> = {
  INFINITY: {
    id: 'INFINITY',
    label: 'INFINITY',
    bg: '#5C3414',
    ink: '#E8D3A8',
    border: '#C9A461',
  },
  'FLORA FOR WOMEN': {
    id: 'FLORA FOR WOMEN',
    label: 'FLORA FOR WOMEN',
    bg: '#4B1322',
    ink: '#E8C6C8',
    border: '#C99FA2',
  },
  'OFFICE FOR MEN': {
    id: 'OFFICE FOR MEN',
    label: 'OFFICE FOR MEN',
    bg: '#152536',
    ink: '#E4E9EF',
    border: '#B8C3D0',
  },
  KHAMRAH: {
    id: 'KHAMRAH',
    label: 'KHAMRAH',
    bg: '#24160A',
    ink: '#E2C88B',
    border: '#BE9E5E',
  },
  DESTINY: {
    id: 'DESTINY',
    label: 'DESTINY',
    bg: '#1F3024',
    ink: '#DFC487',
    border: '#B89C5F',
  },
  SUKOON: {
    id: 'SUKOON',
    label: 'SUKOON',
    bg: '#EAE2D3',
    ink: '#1E1913',
    border: '#A98E62',
  },
  '9PM DARK': {
    id: '9PM DARK',
    label: '9PM DARK',
    bg: '#0E0F0F',
    ink: '#E3C88B',
    border: '#BA9D5F',
  },
  WANTED: {
    id: 'WANTED',
    label: 'WANTED',
    bg: '#0E3A40',
    ink: '#E3C88B',
    border: '#BA9D5F',
  },
};

export function resolveStickerTheme(
  product: Pick<StorefrontProduct, 'name' | 'bottleAccentHex'>
): StickerTheme {
  const upper = product.name.trim().toUpperCase();
  if (STICKER_THEMES[upper]) return STICKER_THEMES[upper];

  for (const key of Object.keys(STICKER_THEMES)) {
    if (upper.includes(key) || key.includes(upper)) {
      return { ...STICKER_THEMES[key], label: upper };
    }
  }

  const customHex = /^#[0-9a-fA-F]{6}$/.test(product.bottleAccentHex || '')
    ? product.bottleAccentHex
    : '#1A2426';

  return {
    id: 'CUSTOM',
    label: upper.slice(0, 18),
    bg: customHex,
    ink: '#E6D3B3',
    border: '#D9BC8C',
  };
}

export const ZyrogCapStickerBadge: React.FC<{
  product: Pick<StorefrontProduct, 'name' | 'bottleAccentHex'>;
  className?: string;
}> = ({ product, className = 'w-12 h-12' }) => {
  const theme = resolveStickerTheme(product);
  const label = theme.label;
  const labelFontSize = label.length > 13 ? 7.2 : label.length > 9 ? 8.2 : 9.4;

  return (
    <svg
      viewBox="0 0 100 100"
      className={`${className} drop-shadow-md select-none`}
      aria-label={`${label} cap emblem`}
      role="img"
    >
      <rect x="2" y="2" width="96" height="96" rx="13" fill={theme.bg} />
      <rect
        x="7"
        y="7"
        width="86"
        height="86"
        rx="9"
        fill="none"
        stroke={theme.border}
        strokeWidth="1.4"
        strokeOpacity="0.88"
      />
      <rect
        x="11"
        y="11"
        width="78"
        height="78"
        rx="6"
        fill="none"
        stroke={theme.border}
        strokeWidth="0.65"
        strokeOpacity="0.52"
      />

      {/* Interlocked Geometric Z + Ascending Arrow */}
      <g
        fill="none"
        stroke={theme.ink}
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M 35 20 H 53 L 36 37 H 55" />
        <path d="M 42 36 L 63 17" />
        <path d="M 55 17 H 63 V 25" />
        <path d="M 45 26 V 37" strokeWidth="1.8" />
      </g>

      <text
        x="50"
        y="55"
        textAnchor="middle"
        fill={theme.ink}
        fontFamily="Bodoni Moda, Georgia, serif"
        fontSize="14.5"
        fontWeight="600"
        letterSpacing="2.4"
      >
        ZYROG
      </text>

      {/* Hairline Diamond Divider */}
      <line
        x1="21"
        y1="65"
        x2="45"
        y2="65"
        stroke={theme.border}
        strokeWidth="0.8"
        strokeOpacity="0.7"
      />
      <polygon points="50,62.3 52.7,65 50,67.7 47.3,65" fill={theme.ink} />
      <line
        x1="55"
        y1="65"
        x2="79"
        y2="65"
        stroke={theme.border}
        strokeWidth="0.8"
        strokeOpacity="0.7"
      />

      <text
        x="50"
        y="80"
        textAnchor="middle"
        fill={theme.ink}
        fontFamily="Manrope, system-ui, sans-serif"
        fontSize={labelFontSize}
        fontWeight="600"
        letterSpacing="1.6"
      >
        {label}
      </text>
    </svg>
  );
};
