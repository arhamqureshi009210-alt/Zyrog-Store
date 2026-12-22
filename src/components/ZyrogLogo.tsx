import React from 'react';

export const ZYROG_LOGO_SRC = '/assets/aistudio/zyrorg_profile.pgp_2221a134.jpeg';

interface ZyrogLogoProps {
  className?: string;
  size?: number | string;
  color?: string;
  showText?: boolean;
  variant?: 'default' | 'thermal';
}

export const ZyrogLogo: React.FC<ZyrogLogoProps> = ({
  className = '',
  size = 72,
  showText = true,
  variant = 'default',
}) => {
  const numericSize = typeof size === 'number' ? size : parseInt(String(size), 10) || 72;

  // When showText is false (compact header / short thermal header), zoom slightly onto the ZR emblem;
  // when showText is true (login screen / full 80mm thermal receipt), display the complete ZR + ZYROG mark.
  const containerWidth = showText ? numericSize : numericSize;
  const containerHeight = showText ? Math.round(numericSize * 0.92) : numericSize;

  return (
    <div
      className={`inline-flex flex-col items-center justify-center overflow-hidden ${className}`}
      style={{
        width: `${containerWidth}px`,
        height: `${containerHeight}px`,
        backgroundColor: 'transparent',
      }}
    >
      <img
        src={ZYROG_LOGO_SRC}
        alt="ZYROG FRAGRANCE Official Logo"
        crossOrigin="anonymous"
        className="block select-none object-contain"
        style={{
          width: showText ? '100%' : '145%',
          height: showText ? '100%' : '145%',
          objectPosition: showText ? 'center center' : '50% 24%',
          mixBlendMode: 'multiply',
          filter:
            variant === 'thermal'
              ? 'grayscale(100%) contrast(210%) brightness(1.06)'
              : 'grayscale(100%) contrast(145%) brightness(1.04)',
          imageRendering: variant === 'thermal' ? 'crisp-edges' : 'auto',
        }}
      />
    </div>
  );
};
