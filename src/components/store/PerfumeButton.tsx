import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { playSpray } from '../../utils/audioFeedback';
import { useStoreMotion } from './StoreMotion';

const PILL =
  'M36 118 L184 118 C198 118 210 130 210 144 C210 158 198 170 184 170 L36 170 C22 170 10 158 10 144 C10 130 22 118 36 118 Z';
const BOTTLE =
  'M84 72 L136 72 C148 72 158 84 158 98 C158 150 154 170 136 170 L84 170 C66 170 62 150 62 98 C62 84 72 72 84 72 Z';

type Props = {
  label?: string;
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
  compact?: boolean;
  dropToBag?: boolean;
};

export default function PerfumeButton({
  label = 'Add to bag',
  onClick,
  disabled,
  className = '',
  compact = false,
  dropToBag = true,
}: Props) {
  const [hover, setHover] = useState(false);
  const [busy, setBusy] = useState(false);
  const [burst, setBurst] = useState(0);
  const lock = useRef(false);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const timersRef = useRef<number[]>([]);
  const reduced = useReducedMotion();
  const { triggerDropToBag } = useStoreMotion();

  const open = !disabled && (hover || busy);
  const t = { duration: reduced ? 0 : 0.5, ease: [0.65, 0, 0.35, 1] as const };

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
    };
  }, []);

  const click = () => {
    if (disabled || lock.current) return;
    lock.current = true;
    onClick?.();
    if (dropToBag) {
      triggerDropToBag(buttonRef.current);
    }
    setBusy(true);

    const sprayTimer = window.setTimeout(
      () => {
        setBurst((b) => b + 1);
        playSpray();
      },
      open || reduced ? 0 : 480
    );
    const unlockTimer = window.setTimeout(() => {
      setBusy(false);
      lock.current = false;
    }, 1500);
    timersRef.current.push(sprayTimer, unlockTimer);
  };

  const fontSize = label.length > 16 ? 13 : label.length > 12 ? 14.5 : 16;

  return (
    <button
      ref={buttonRef}
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={click}
      onPointerEnter={(e) => e.pointerType === 'mouse' && setHover(true)}
      onPointerLeave={() => setHover(false)}
      onFocus={(e) => setHover(e.currentTarget.matches(':focus-visible'))}
      onBlur={() => setHover(false)}
      className={`cursor-pointer select-none touch-manipulation rounded-2xl focus-visible:outline-2 focus-visible:outline-[#6C5CE7] focus-visible:outline-offset-2 disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
    >
      <svg
        width={compact ? 156 : 220}
        height={compact ? 74 : 180}
        viewBox={compact ? '0 82 220 96' : '0 0 220 180'}
        overflow="visible"
        aria-hidden="true"
        className="block max-w-full h-auto overflow-visible"
      >
        <motion.g initial={false} animate={{ opacity: open ? 1 : 0, y: open ? 0 : 60 }} transition={t}>
          <rect x="96" y="56" width="28" height="18" fill="#9FB5B3" />
          <motion.g animate={{ y: burst && busy ? [0, 6, 0] : 0 }} transition={{ duration: 0.25 }}>
            <rect x="90" y="32" width="40" height="25" rx="5" fill="#F2A63B" />
            <circle cx="126" cy="43" r="3" fill="#101819" />
          </motion.g>
        </motion.g>
        <motion.path
          initial={false}
          animate={{ d: open ? BOTTLE : PILL, fill: open ? '#0E5960' : '#062B2F' }}
          transition={t}
          stroke="#F2A63B"
          strokeWidth="2"
        />
        <motion.text
          x="110"
          y="149"
          textAnchor="middle"
          fill="#E8F1EF"
          fontSize={fontSize}
          fontWeight="600"
          fontFamily="Manrope, system-ui, sans-serif"
          initial={false}
          animate={{ opacity: open ? 0 : 1 }}
          transition={t}
        >
          {label}
        </motion.text>
        <motion.g initial={false} animate={{ opacity: open ? 1 : 0 }} transition={t}>
          <rect x="78" y="108" width="64" height="32" rx="3" fill="#E8F1EF" />
          <text
            x="110"
            y="129"
            textAnchor="middle"
            fill="#062B2F"
            fontSize="14"
            fontWeight="700"
            fontFamily="Bodoni Moda, Georgia, serif"
          >
            ZYROG
          </text>
        </motion.g>
        {busy &&
          burst > 0 &&
          !reduced &&
          Array.from({ length: 30 }, (_, i) => (
            <motion.circle
              key={`${burst}-${i}`}
              cx="132"
              cy="43"
              fill="#6C5CE7"
              initial={{ r: 1, opacity: 0.9, x: 0, y: 0 }}
              animate={{
                r: 3 + (i % 5) * 2,
                opacity: 0,
                x: 40 + ((i * 37) % 90),
                y: ((i * 53) % 80) - 45,
              }}
              transition={{ duration: 0.8, delay: (i % 6) * 0.025, ease: 'easeOut' }}
            />
          ))}
      </svg>
    </button>
  );
}
