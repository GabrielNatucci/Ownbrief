import { useCallback, useState } from 'react';

export type TextScale = 'small' | 'normal' | 'large';

const ORDER: TextScale[] = ['small', 'normal', 'large'];
const STORAGE_KEY = 'reader.textScale';

function readInitial(): TextScale {
  const stored = window.localStorage.getItem(STORAGE_KEY);
  return ORDER.includes(stored as TextScale) ? (stored as TextScale) : 'normal';
}

export function useTextScale() {
  const [scale, setScale] = useState<TextScale>(readInitial);

  const cycle = useCallback(() => {
    setScale((current) => {
      const next =
        ORDER[(ORDER.indexOf(current) + 1) % ORDER.length] ?? 'normal';
      window.localStorage.setItem(STORAGE_KEY, next);
      return next;
    });
  }, []);

  return { scale, cycle };
}
