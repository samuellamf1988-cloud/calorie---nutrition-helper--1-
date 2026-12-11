// components/MotionPrimitives.tsx
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

/* -------------------------------------------------------------------------- */
/* 1. 水波按钮 + 按压过冲回弹 (RippleButton)                                   */
/* -------------------------------------------------------------------------- */
interface RippleWave {
  id: number;
  x: number;
  y: number;
  size: number;
}

export interface RippleButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  rippleColor?: string;
}

export const RippleButton: React.FC<RippleButtonProps> = ({
  children,
  className = '',
  onClick,
  onPointerDown,
  rippleColor = 'rgba(255, 255, 255, 0.38)',
  disabled,
  ...rest
}) => {
  const [ripples, setRipples] = useState<RippleWave[]>([]);
  const nextId = useRef(0);

  const spawnRipple = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      if (disabled) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const size = Math.max(rect.width, rect.height) * 2.1;
      const x = e.clientX ? e.clientX - rect.left : rect.width / 2;
      const y = e.clientY ? e.clientY - rect.top : rect.height / 2;
      const id = ++nextId.current;
      setRipples((prev) => [...prev.slice(-3), { id, x, y, size }]);
      window.setTimeout(() => {
        setRipples((prev) => prev.filter((r) => r.id !== id));
      }, 620);
    },
    [disabled],
  );

  return (
    <button
      {...rest}
      disabled={disabled}
      onPointerDown={(e) => {
        spawnRipple(e);
        onPointerDown?.(e);
      }}
      onClick={onClick}
      className={`relative overflow-hidden spring-press ${className}`}
    >
      <span className="relative z-10 inline-flex items-center justify-center gap-inherit w-full h-full">
        {children}
      </span>
      {ripples.map((r) => (
        <span
          key={r.id}
          aria-hidden="true"
          className="pointer-events-none absolute rounded-full animate-ripple"
          style={{
            left: r.x - r.size / 2,
            top: r.y - r.size / 2,
            width: r.size,
            height: r.size,
            backgroundColor: rippleColor,
          }}
        />
      ))}
    </button>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. 缓停数字滚动 (AnimatedNumber)                                            */
/* -------------------------------------------------------------------------- */
interface AnimatedNumberProps {
  value: number;
  duration?: number;
  decimals?: number;
  className?: string;
}

export const AnimatedNumber: React.FC<AnimatedNumberProps> = ({
  value,
  duration = 720,
  decimals = 0,
  className = '',
}) => {
  const [display, setDisplay] = useState<number>(value);
  const prevRef = useRef<number>(value);

  useEffect(() => {
    const startVal = prevRef.current;
    const endVal = Number.isFinite(value) ? value : 0;
    if (Math.abs(startVal - endVal) < 0.001) {
      setDisplay(endVal);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      // easeOutQuart：前段轻快，尾段慢慢停稳，不突然刹住
      const eased = 1 - Math.pow(1 - progress, 4);
      const current = startVal + (endVal - startVal) * eased;
      setDisplay(current);

      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        prevRef.current = endVal;
        setDisplay(endVal);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      prevRef.current = endVal;
    };
  }, [value, duration]);

  const formatted = decimals > 0 ? display.toFixed(decimals) : String(Math.round(display));
  return <span className={className}>{formatted}</span>;
};

/* -------------------------------------------------------------------------- */
/* 3. 弹性质量开关滑块 (ElasticSwitch：起步拉长，落位压回正圆)                  */
/* -------------------------------------------------------------------------- */
interface ElasticSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  ariaLabel?: string;
}

export const ElasticSwitch: React.FC<ElasticSwitchProps> = ({
  checked,
  onChange,
  ariaLabel,
}) => {
  const [stretching, setStretching] = useState(false);

  const handleToggle = () => {
    setStretching(true);
    onChange(!checked);
    window.setTimeout(() => setStretching(false), 340);
  };

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      onClick={handleToggle}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors duration-300 cursor-pointer ${
        checked ? 'bg-[#E06D44]' : 'bg-[#DDD1C3]'
      }`}
    >
      <span
        className={`h-5 w-5 rounded-full bg-[#FFFDF9] shadow-sm transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
          checked ? 'translate-x-5' : 'translate-x-0'
        } ${stretching ? 'scale-x-[1.34] scale-y-[0.84]' : 'scale-x-100 scale-y-100'}`}
      />
    </button>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. 一笔画勾选 + 粒子爆散 (StrokeCheckmark & BurstParticles)                  */
/* -------------------------------------------------------------------------- */
export const StrokeCheckmark: React.FC<{ className?: string }> = ({ className = 'h-4 w-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2.75}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M5 13l4 4L19 7" className="animate-stroke-check" />
  </svg>
);

const BURST_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315];
const BURST_COLORS = ['#E06D44', '#FFD1A8', '#E9966C', '#4D8B68', '#F2B863'];

export const BurstParticles: React.FC<{ triggerKey: number }> = ({ triggerKey }) => {
  if (triggerKey <= 0) return null;
  return (
    <span
      key={triggerKey}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-visible z-20"
    >
      {BURST_ANGLES.map((deg, idx) => {
        const rad = (deg * Math.PI) / 180;
        const dist = idx % 2 === 0 ? 36 : 26;
        const tx = Math.round(Math.cos(rad) * dist);
        const ty = Math.round(Math.sin(rad) * dist);
        return (
          <span
            key={deg}
            className="absolute h-2 w-2 rounded-full animate-particle-burst"
            style={
              {
                backgroundColor: BURST_COLORS[idx % BURST_COLORS.length],
                '--tx': `${tx}px`,
                '--ty': `${ty}px`,
              } as React.CSSProperties
            }
          />
        );
      })}
    </span>
  );
};

/* -------------------------------------------------------------------------- */
/* 5. 汉堡变叉一体变形图标 (MorphMenuIcon)                                     */
/* -------------------------------------------------------------------------- */
export const MorphMenuIcon: React.FC<{ isOpen: boolean; className?: string }> = ({
  isOpen,
  className = 'w-4 h-4',
}) => (
  <span className={`relative inline-flex items-center justify-center ${className}`} aria-hidden="true">
    <span
      className={`absolute h-[2px] w-4 rounded-full bg-current transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
        isOpen ? 'translate-y-0 rotate-45' : '-translate-y-[5px] rotate-0'
      }`}
    />
    <span
      className={`absolute h-[2px] w-4 rounded-full bg-current transition-all duration-200 ${
        isOpen ? 'opacity-0 scale-x-0' : 'opacity-100 scale-x-100'
      }`}
    />
    <span
      className={`absolute h-[2px] w-4 rounded-full bg-current transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
        isOpen ? 'translate-y-0 -rotate-45' : 'translate-y-[5px] rotate-0'
      }`}
    />
  </span>
);

/* -------------------------------------------------------------------------- */
/* 6. 流体滑落导航/胶囊容器 (LiquidPillGroup：底色像水滴一样滑到下一格)        */
/* -------------------------------------------------------------------------- */
export interface LiquidPillOption<T extends string> {
  id: T;
  label: React.ReactNode;
  icon?: React.ComponentType<{ className?: string }>;
}

interface LiquidPillGroupProps<T extends string> {
  items: LiquidPillOption<T>[];
  activeId: T;
  onChange: (id: T) => void;
  containerClassName?: string;
  indicatorClassName?: string;
  buttonClassName?: string;
  activeTextClassName?: string;
  inactiveTextClassName?: string;
  verticalMobile?: boolean;
}

export function LiquidPillGroup<T extends string>({
  items,
  activeId,
  onChange,
  containerClassName = '',
  indicatorClassName = 'bg-[#E06D44] shadow-sm shadow-[#E06D44]/25',
  buttonClassName = 'px-3 lg:px-4 py-2 text-xs lg:text-sm',
  activeTextClassName = 'text-white',
  inactiveTextClassName = 'text-[#6D5F57] hover:text-[#2D231E]',
  verticalMobile = false,
}: LiquidPillGroupProps<T>) {
  const containerRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [indicator, setIndicator] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });
  const [sliding, setSliding] = useState(false);
  const [waves, setWaves] = useState<Array<{ id: number; x: number; y: number; size: number }>>([]);
  const waveIdRef = useRef(0);

  const measure = useCallback(() => {
    const container = containerRef.current;
    const activeEl = itemRefs.current[activeId];
    if (!container || !activeEl) return;
    setIndicator({
      left: activeEl.offsetLeft,
      width: activeEl.offsetWidth,
      ready: true,
    });
  }, [activeId]);

  const itemsKey = items.map((i) => `${i.id}:${typeof i.label === 'string' ? i.label : ''}`).join('|');

  useLayoutEffect(() => {
    measure();
  }, [measure, itemsKey]);

  useEffect(() => {
    const container = containerRef.current;
    window.addEventListener('resize', measure);
    let ro: ResizeObserver | undefined;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => measure());
      if (container) ro.observe(container);
      Object.values(itemRefs.current).forEach((el) => {
        if (el) ro?.observe(el);
      });
    }
    return () => {
      window.removeEventListener('resize', measure);
      ro?.disconnect();
    };
  }, [measure, itemsKey]);

  // 指针落点水波：记录真实按下的物理坐标，让水波留在指尖位置原地散开，不跟着滑块移动
  const spawnPointerWave = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const x = e.clientX ? e.clientX - rect.left : rect.width / 2;
    const y = e.clientY ? e.clientY - rect.top : rect.height / 2;
    const size = Math.max(150, rect.height * 2.8);
    const id = ++waveIdRef.current;
    setWaves((prev) => [...prev.slice(-3), { id, x, y, size }]);
    window.setTimeout(() => {
      setWaves((prev) => prev.filter((w) => w.id !== id));
    }, 760);
  }, []);

  const handleSelect = (id: T) => {
    if (id !== activeId) {
      setSliding(true);
      window.setTimeout(() => setSliding(false), 360);
    }
    onChange(id);
  };

  return (
    <div
      ref={containerRef}
      onPointerDown={spawnPointerWave}
      className={`relative flex items-center overflow-hidden ${containerClassName}`}
    >
      {indicator.ready && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute top-1 bottom-1 rounded-full transition-all duration-350 ease-[cubic-bezier(0.34,1.35,0.64,1)] ${indicatorClassName}`}
          style={{
            left: indicator.left,
            width: indicator.width,
            transform: sliding ? 'scaleX(1.03) scaleY(0.94)' : 'scaleX(1) scaleY(1)',
          }}
        />
      )}

      {/* 跟随指尖落点、独立于控件滑块散开的双层水波纹 */}
      {waves.map((w) => (
        <React.Fragment key={w.id}>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute z-20 rounded-full animate-ripple"
            style={{
              left: w.x - w.size / 2,
              top: w.y - w.size / 2,
              width: w.size,
              height: w.size,
              background:
                'radial-gradient(circle, rgba(255,255,255,0.58) 0%, rgba(224,109,68,0.34) 46%, rgba(224,109,68,0.12) 72%, transparent 100%)',
            }}
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute z-20 rounded-full border border-[#E06D44]/45 animate-ripple-ring"
            style={{
              left: w.x - w.size / 2,
              top: w.y - w.size / 2,
              width: w.size,
              height: w.size,
            }}
          />
        </React.Fragment>
      ))}

      {items.map((item) => {
        const Icon = item.icon;
        const isActive = item.id === activeId;
        return (
          <button
            key={item.id}
            ref={(el) => {
              itemRefs.current[item.id] = el;
            }}
            type="button"
            onClick={() => handleSelect(item.id)}
            className={`relative z-10 inline-flex items-center justify-center whitespace-nowrap shrink-0 rounded-full font-semibold transition-colors duration-200 cursor-pointer spring-press ${
              verticalMobile ? 'flex-col gap-0.5' : 'gap-1.5'
            } ${buttonClassName} ${isActive ? activeTextClassName : inactiveTextClassName}`}
          >
            {Icon && <Icon className={verticalMobile ? 'h-4 w-4 shrink-0' : 'h-3.5 w-3.5 lg:h-4 lg:w-4 shrink-0'} />}
            <span>{item.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 7. 卡片追光 + 向下滚动错落浮现 (SpotlightCard)                               */
/* -------------------------------------------------------------------------- */
interface SpotlightCardProps extends React.HTMLAttributes<HTMLDivElement> {
  staggerIndex?: number;
  spotlightColor?: string;
}

export const SpotlightCard: React.FC<SpotlightCardProps> = ({
  children,
  className = '',
  staggerIndex = 0,
  onPointerMove,
  onPointerLeave,
  style,
  ...rest
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.06, rootMargin: '0px 0px -20px 0px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = cardRef.current;
    if (el) {
      const rect = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${e.clientX - rect.left}px`);
      el.style.setProperty('--my', `${e.clientY - rect.top}px`);
      el.style.setProperty('--glow-opacity', '1');
    }
    onPointerMove?.(e);
  };

  const handleLeave = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = cardRef.current;
    if (el) {
      el.style.setProperty('--glow-opacity', '0');
    }
    onPointerLeave?.(e);
  };

  return (
    <div
      ref={cardRef}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      className={`bento-spotlight reveal-stagger ${visible ? 'is-visible' : ''} ${className}`}
      style={
        {
          '--stagger-delay': `${Math.min(staggerIndex, 6) * 75}ms`,
          ...style,
        } as React.CSSProperties
      }
      {...rest}
    >
      {children}
    </div>
  );
};
