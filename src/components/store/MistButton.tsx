import React, { useState, useRef } from 'react';

interface MistButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost';
  children: React.ReactNode;
}

const MIST_PARTICLES = [
  { tx: '22px', ty: '-18px', size: 10, delay: 0 },
  { tx: '36px', ty: '-6px', size: 14, delay: 40 },
  { tx: '28px', ty: '8px', size: 11, delay: 70 },
  { tx: '48px', ty: '-22px', size: 16, delay: 80 },
  { tx: '44px', ty: '-2px', size: 18, delay: 110 },
  { tx: '-20px', ty: '-16px', size: 10, delay: 20 },
  { tx: '-32px', ty: '-4px', size: 14, delay: 50 },
  { tx: '-14px', ty: '-26px', size: 12, delay: 90 },
  { tx: '8px', ty: '-30px', size: 15, delay: 30 },
  { tx: '0px', ty: '-24px', size: 12, delay: 60 },
];

/**
 * Interactive CTA button where hovering/clicking briefly morphs/reveals
 * a refined 2D perfume bottle silhouette that presses its atomizer and
 * emits a soft blush mist cloud (compositor-only transform + opacity).
 */
export const MistButton: React.FC<MistButtonProps> = ({
  variant = 'primary',
  children,
  className = '',
  onClick,
  onMouseEnter,
  disabled,
  type = 'button',
  ...rest
}) => {
  const [burstKey, setBurstKey] = useState(0);
  const [isSpraying, setIsSpraying] = useState(false);
  const timerRef = useRef<number | null>(null);

  const triggerMist = () => {
    if (disabled) return;
    setBurstKey((k) => k + 1);
    setIsSpraying(true);
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setIsSpraying(false);
    }, 640);
  };

  const handleMouseEnter = (e: React.MouseEvent<HTMLButtonElement>) => {
    triggerMist();
    onMouseEnter?.(e);
  };

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    triggerMist();
    onClick?.(e);
  };

  const variantClasses =
    variant === 'primary'
      ? 'bg-[#590d22] text-[#fff0f3] hover:bg-[#800f2f] border border-[#590d22] dark:bg-[#a4133c] dark:text-[#fff0f3] dark:border-[#ff8fa3]/35 dark:hover:bg-[#c9184a]'
      : variant === 'secondary'
      ? 'bg-transparent text-[#590d22] dark:text-[#fff0f3] border border-[#590d22]/35 dark:border-[#ffb3c1]/40 hover:border-[#a4133c] hover:bg-[#ffccd5]/25 dark:hover:bg-[#800f2f]/30 dark:hover:border-[#ff8fa3]'
      : 'bg-transparent text-[#800f2f] dark:text-[#ffb3c1] hover:text-[#590d22] dark:hover:text-white border border-transparent';

  return (
    <button
      type={type}
      disabled={disabled}
      onMouseEnter={handleMouseEnter}
      onClick={handleClick}
      className={`relative overflow-visible inline-flex items-center justify-center gap-2 transition-colors duration-200 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${variantClasses} ${className}`}
      {...rest}
    >
      {/* Button Label */}
      <span
        className={`inline-flex items-center gap-2 transition-opacity duration-150 ${
          isSpraying ? 'opacity-20' : 'opacity-100'
        }`}
      >
        {children}
      </span>

      {/* Animated 2D Perfume Bottle & Mist Overlay */}
      {isSpraying && burstKey > 0 && (
        <span
          key={burstKey}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center z-20"
        >
          {/* Minimal 2D Perfume Flacon Silhouette */}
          <svg
            viewBox="0 0 40 44"
            className="w-7 h-7 zyrog-bottle-flash"
            fill="none"
          >
            {/* Atomizer Nozzle Cap */}
            <rect
              x="16"
              y="3"
              width="8"
              height="6"
              rx="1"
              className="fill-[#ffb3c1] dark:fill-[#fff0f3] zyrog-atomizer-press"
            />
            {/* Neck Collar */}
            <rect
              x="14.5"
              y="9"
              width="11"
              height="3.5"
              rx="0.8"
              className="fill-[#ff8fa3] dark:fill-[#ffccd5]"
            />
            {/* Heavy Glass Bottle Body */}
            <rect
              x="9"
              y="13"
              width="22"
              height="26"
              rx="3"
              className="fill-[#fff0f3]/95 dark:fill-[#fff0f3]/95 stroke-[#800f2f] dark:stroke-[#590d22]"
              strokeWidth="1.6"
            />
            {/* Liquid Inside */}
            <rect
              x="11.5"
              y="20"
              width="17"
              height="16.5"
              rx="1.5"
              className="fill-[#c9184a]/80"
            />
            {/* Label */}
            <rect
              x="14"
              y="23"
              width="12"
              height="9"
              rx="0.5"
              className="fill-[#590d22]"
            />
            <line x1="16" y1="27.5" x2="24" y2="27.5" stroke="#ffccd5" strokeWidth="1.2" />
          </svg>

          {/* Soft Rose & Blush Mist Spray Cloud */}
          {MIST_PARTICLES.map((p, idx) => (
            <span
              key={idx}
              className="zyrog-mist-particle absolute rounded-full bg-[#ffccd5] dark:bg-[#fff0f3]"
              style={{
                width: `${p.size}px`,
                height: `${p.size}px`,
                animationDelay: `${p.delay}ms`,
                ['--mist-tx' as any]: p.tx,
                ['--mist-ty' as any]: p.ty,
                filter: 'blur(2px)',
              }}
            />
          ))}
        </span>
      )}
    </button>
  );
};
