import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'motion/react';

interface FlyingDrop {
  id: number;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
}

interface StoreMotionContextValue {
  triggerDropToBag: (originEl?: HTMLElement | null) => void;
  bagPulseKey: number;
}

const StoreMotionContext = createContext<StoreMotionContextValue>({
  triggerDropToBag: () => {},
  bagPulseKey: 0,
});

export function useStoreMotion(): StoreMotionContextValue {
  return useContext(StoreMotionContext);
}

export const StoreMotionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [drops, setDrops] = useState<FlyingDrop[]>([]);
  const [bagPulseKey, setBagPulseKey] = useState(0);
  const idRef = useRef(0);
  const reduced = useReducedMotion();

  const triggerDropToBag = useCallback(
    (originEl?: HTMLElement | null) => {
      if (reduced || typeof window === 'undefined') {
        setBagPulseKey((k) => k + 1);
        return;
      }

      const bagEl = document.querySelector('[data-bag-target="true"]') as HTMLElement | null;
      const bagRect = bagEl?.getBoundingClientRect();
      const endX = bagRect ? bagRect.left + bagRect.width / 2 : window.innerWidth - 48;
      const endY = bagRect ? bagRect.top + bagRect.height / 2 : 32;

      const srcRect = originEl?.getBoundingClientRect();
      const startX = srcRect ? srcRect.left + srcRect.width / 2 : window.innerWidth / 2;
      const startY = srcRect ? srcRect.top + srcRect.height * 0.35 : window.innerHeight / 2;

      const id = ++idRef.current;
      setDrops((prev) => [...prev, { id, startX, startY, endX, endY }]);

      window.setTimeout(() => {
        setBagPulseKey((k) => k + 1);
        setDrops((prev) => prev.filter((d) => d.id !== id));
      }, 620);
    },
    [reduced]
  );

  return (
    <StoreMotionContext.Provider value={{ triggerDropToBag, bagPulseKey }}>
      <LayoutGroup id="zyrog-store-transitions">
        {children}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[70] overflow-hidden"
        >
          <AnimatePresence>
            {drops.map((d) => (
              <motion.div
                key={d.id}
                initial={{ x: d.startX - 10, y: d.startY - 12, scale: 0.75, opacity: 0.95 }}
                animate={{
                  x: [d.startX - 10, (d.startX + d.endX) / 2 - 10, d.endX - 10],
                  y: [d.startY - 12, Math.min(d.startY, d.endY) - 64, d.endY - 12],
                  scale: [0.85, 1.15, 0.45],
                  opacity: [0.95, 1, 0.1],
                }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.58, ease: [0.22, 1, 0.36, 1] }}
                className="absolute top-0 left-0 w-5 h-6"
              >
                <svg viewBox="0 0 24 28" className="w-full h-full drop-shadow-sm">
                  <defs>
                    <linearGradient id={`drop-${d.id}`} x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#6C5CE7" />
                      <stop offset="100%" stopColor="#F2A63B" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M12 1C12 1 3 11.5 3 17.8C3 22.8 7 26.8 12 26.8C17 26.8 21 22.8 21 17.8C21 11.5 12 1 12 1Z"
                    fill={`url(#drop-${d.id})`}
                  />
                </svg>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </LayoutGroup>
    </StoreMotionContext.Provider>
  );
};

interface LineRevealHeadingProps {
  lines: string[];
  as?: 'h1' | 'h2' | 'h3';
  className?: string;
}

export const LineRevealHeading: React.FC<LineRevealHeadingProps> = ({
  lines,
  as = 'h2',
  className = '',
}) => {
  const reduced = useReducedMotion();
  const Tag = as;

  return (
    <Tag className={`font-serif ${className}`} style={{ textWrap: 'balance' }}>
      {lines.map((line, idx) => (
        <span key={`${line}-${idx}`} className="block overflow-hidden">
          <motion.span
            className="block"
            initial={reduced ? false : { y: '100%', opacity: 0 }}
            whileInView={{ y: '0%', opacity: 1 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{
              duration: reduced ? 0 : 0.6,
              delay: reduced ? 0 : idx * 0.08,
              ease: [0.22, 1, 0.36, 1],
            }}
          >
            {line}
          </motion.span>
        </span>
      ))}
    </Tag>
  );
};
