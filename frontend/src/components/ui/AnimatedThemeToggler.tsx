import { Moon, Sun } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useI18n } from '../../i18n';
import styles from './AnimatedThemeToggler.module.css';

type TransitionVariant =
  | 'circle'
  | 'square'
  | 'triangle'
  | 'diamond'
  | 'hexagon'
  | 'rectangle'
  | 'star';

interface AnimatedThemeTogglerProps {
  duration?: number;
  variant?: TransitionVariant;
  fromCenter?: boolean;
  className?: string;
}

function polygonCollapsed(point: string, vertexCount: number): string {
  const pairs = Array.from({ length: vertexCount }, () => point).join(', ');
  return `polygon(${pairs})`;
}

/**
 * Clip-path pair used by the view transition. All coordinates are percentages
 * of the snapshot reference box, which keeps them correct on fractional
 * display scales.
 */
function getClipPaths(
  variant: TransitionVariant,
  cx: number,
  cy: number,
  maxRadius: number,
  viewportWidth: number,
  viewportHeight: number
): [string, string] {
  const toX = (x: number) => `${(x / viewportWidth) * 100}%`;
  const toY = (y: number) => `${(y / viewportHeight) * 100}%`;
  const point = (x: number, y: number) => `${toX(x)} ${toY(y)}`;
  // circle() percentage radii resolve against hypot(w, h) / sqrt(2).
  const toRadius = (r: number) =>
    `${(r / (Math.hypot(viewportWidth, viewportHeight) / Math.SQRT2)) * 100}%`;

  switch (variant) {
    case 'square': {
      const halfSide =
        Math.max(
          Math.max(cx, viewportWidth - cx),
          Math.max(cy, viewportHeight - cy)
        ) * 1.05;
      const end = [
        point(cx - halfSide, cy - halfSide),
        point(cx + halfSide, cy - halfSide),
        point(cx + halfSide, cy + halfSide),
        point(cx - halfSide, cy + halfSide)
      ].join(', ');
      return [polygonCollapsed(point(cx, cy), 4), `polygon(${end})`];
    }
    case 'diamond': {
      const r = maxRadius * Math.SQRT2;
      const end = [
        point(cx, cy - r),
        point(cx + r, cy),
        point(cx, cy + r),
        point(cx - r, cy)
      ].join(', ');
      return [polygonCollapsed(point(cx, cy), 4), `polygon(${end})`];
    }
    default:
      return [
        `circle(0% at ${point(cx, cy)})`,
        `circle(${toRadius(maxRadius)} at ${point(cx, cy)})`
      ];
  }
}

export function AnimatedThemeToggler({
  duration = 420,
  variant = 'circle',
  fromCenter = false,
  className
}: AnimatedThemeTogglerProps) {
  const { t } = useI18n();
  const [isDark, setIsDark] = useState(() =>
    document.documentElement.classList.contains('dark')
  );
  const buttonRef = useRef<HTMLButtonElement>(null);
  const busyRef = useRef(false);
  const animationRef = useRef<Animation | null>(null);

  useEffect(() => {
    const sync = () =>
      setIsDark(document.documentElement.classList.contains('dark'));
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class']
    });
    return () => observer.disconnect();
  }, []);

  const toggle = useCallback(() => {
    const button = buttonRef.current;
    if (!button || busyRef.current) {
      return;
    }

    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    let x = viewportWidth / 2;
    let y = viewportHeight / 2;
    if (!fromCenter) {
      const { top, left, width, height } = button.getBoundingClientRect();
      x = left + width / 2;
      y = top + height / 2;
    }

    const maxRadius = Math.hypot(
      Math.max(x, viewportWidth - x),
      Math.max(y, viewportHeight - y)
    );

    const applyTheme = () => {
      const next = !isDark;
      document.documentElement.classList.toggle('dark', next);
      window.localStorage.setItem('theme', next ? 'dark' : 'light');
      setIsDark(next);
    };

    if (typeof document.startViewTransition !== 'function') {
      applyTheme();
      return;
    }

    const clipPaths = getClipPaths(
      variant,
      x,
      y,
      maxRadius,
      viewportWidth,
      viewportHeight
    );

    const root = document.documentElement;
    root.dataset.themeTransition = 'active';
    root.style.setProperty('--theme-toggle-duration', `${duration}ms`);

    const cleanup = () => {
      busyRef.current = false;
      delete root.dataset.themeTransition;
      root.style.removeProperty('--theme-toggle-duration');
      animationRef.current?.cancel();
      animationRef.current = null;
    };

    busyRef.current = true;
    const transition = document.startViewTransition(() => {
      flushSync(applyTheme);
    });

    transition.finished.finally(cleanup).catch(() => {});

    transition.ready
      .then(() => {
        animationRef.current = root.animate(
          { clipPath: clipPaths },
          {
            duration,
            easing: 'ease-in-out',
            fill: 'forwards',
            pseudoElement: '::view-transition-new(root)'
          }
        );
      })
      .catch(() => {});
  }, [duration, variant, fromCenter, isDark]);

  return (
    <button
      ref={buttonRef}
      type="button"
      className={`${styles.toggle} ${className ?? ''}`}
      onClick={toggle}
      aria-label={isDark ? t('header.theme.toLight') : t('header.theme.toDark')}
    >
      {isDark ? <Sun size={15} /> : <Moon size={15} />}
    </button>
  );
}
