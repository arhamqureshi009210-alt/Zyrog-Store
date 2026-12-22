import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { playSpray } from '../../utils/audioFeedback';

type MistParticle = {
  x: string;
  y: string;
  s: string;
  delay: string;
};

type MistBurst = {
  id: number;
  particles: MistParticle[];
};

type Props = {
  label?: string;
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
  ariaLabel?: string;
};

function createMistParticles(): MistParticle[] {
  return Array.from({ length: 22 }, () => ({
    x: `${30 + Math.random() * 80}px`,
    y: `${-40 + Math.random() * 60}px`,
    s: `${4 + Math.random() * 10}px`,
    delay: `${Math.random() * 0.12}s`,
  }));
}

export default function PerfumeButton({
  label = 'Add to bag',
  onClick,
  disabled,
  className = '',
  ariaLabel,
}: Props) {
  const [bursts, setBursts] = useState<MistBurst[]>([]);
  const nextId = useRef(0);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((timerId) => window.clearTimeout(timerId));
      timersRef.current = [];
    };
  }, []);

  const handleClick = () => {
    if (disabled) return;
    const id = nextId.current++;
    const particles = createMistParticles();
    setBursts((b) => [...b, { id, particles }]);
    const timerId = window.setTimeout(() => {
      setBursts((b) => b.filter((x) => x.id !== id));
      timersRef.current = timersRef.current.filter((t) => t !== timerId);
    }, 900);
    timersRef.current.push(timerId);
    playSpray();
    onClick?.();
  };

  return (
    <>
      <style href="zyrog-perfume-button" precedence="default">
        {css}
      </style>
      <button
        type="button"
        className={`pb ${bursts.length ? 'pb-spray' : ''} ${className}`.trim()}
        onClick={handleClick}
        disabled={disabled}
        aria-label={ariaLabel}
      >
        <span className="pb-cap" aria-hidden="true" />
        <span className="pb-neck" aria-hidden="true" />
        <span className="pb-body">{label}</span>
        {bursts.map((burst) => (
          <span key={burst.id} className="pb-mist" aria-hidden="true">
            {burst.particles.map((p, i) => (
              <i
                key={i}
                style={
                  {
                    '--x': p.x,
                    '--y': p.y,
                    '--s': p.s,
                    animationDelay: p.delay,
                  } as CSSProperties
                }
              />
            ))}
          </span>
        ))}
      </button>
    </>
  );
}

const css = `
.pb{position:relative;width:220px;max-width:100%;height:140px;border:0;background:none;padding:0;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;flex-shrink:0}
.pb:disabled{opacity:.5;cursor:not-allowed}
.pb span{position:absolute;pointer-events:none}
.pb-body,.pb-neck,.pb-cap{left:50%;transform:translateX(-50%);transition:all .45s cubic-bezier(.65,0,.35,1)}
.pb-body{bottom:0;width:100%;max-width:210px;height:52px;border-radius:26px;padding:0 14px;display:grid;place-items:center;text-align:center;line-height:1.15;
  background:linear-gradient(135deg,#800f2f,#590d22 60%,#3a0816);color:#fff8f0;
  font:600 14px system-ui,sans-serif;box-shadow:inset 8px 0 12px -8px #ffffff80}
.pb-neck{bottom:30px;width:30px;height:12px;background:#c9a45c;opacity:0}
.pb-cap{bottom:20px;width:40px;height:28px;border-radius:6px 6px 2px 2px;opacity:0;
  background:linear-gradient(90deg,#8a6a2f,#f1d99a,#8a6a2f)}
.pb:is(:hover,:focus-visible,.pb-spray):not(:disabled) .pb-body{width:88px;height:92px;border-radius:22px 22px 16px 16px;padding:0 8px;font-size:12px}
.pb:is(:hover,:focus-visible,.pb-spray):not(:disabled) .pb-neck{bottom:92px;opacity:1}
.pb:is(:hover,:focus-visible,.pb-spray):not(:disabled) .pb-cap{bottom:104px;opacity:1}
.pb:focus-visible{outline:2px solid #c9a45c;outline-offset:4px;border-radius:12px}
.pb-mist{left:calc(50% + 20px);top:18px}
.pb-mist i{position:absolute;width:var(--s);height:var(--s);border-radius:50%;opacity:0;
  background:radial-gradient(circle,#d9a3b3,transparent 70%);animation:pb-puff .75s ease-out forwards}
@keyframes pb-puff{15%{opacity:1}100%{transform:translate(var(--x),var(--y)) scale(2.2);opacity:0}}
@media (max-width:420px){.pb{width:158px}.pb-body{max-width:158px;font-size:12.5px;padding:0 10px}}
@media (prefers-reduced-motion:reduce){.pb span,.pb i{transition:none!important}.pb-mist{display:none}}
`;
