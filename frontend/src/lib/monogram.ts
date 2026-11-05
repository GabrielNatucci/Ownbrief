const PALETTE = [
  '#00a562',
  '#ff6600',
  '#e01a4f',
  '#111111',
  '#ff4e00',
  '#d33a2c',
  '#5856d6',
  '#0a84ff'
] as const;

export interface Monogram {
  initials: string;
  color: string;
}

/** Deterministic initials + colour so a feed always looks the same. */
export function feedMonogram(title: string): Monogram {
  const words = title
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);

  const initials = (
    words.length > 1
      ? `${words[0]?.[0] ?? ''}${words[1]?.[0] ?? ''}`
      : (words[0] ?? title).slice(0, 2)
  ).toUpperCase();

  let hash = 0;
  for (const char of title) {
    hash = (hash * 31 + (char.codePointAt(0) ?? 0)) % 100_000;
  }

  const color = PALETTE[hash % PALETTE.length] ?? PALETTE[0];

  return { initials: initials || '?', color };
}
