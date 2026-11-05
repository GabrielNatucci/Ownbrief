import { describe, expect, it } from 'vitest';
import {
  plainText,
  readingMinutes,
  relativeTime,
  toParagraphs
} from './format';

describe('relativeTime', () => {
  const now = new Date('2026-11-05T12:00:00Z').getTime();

  it('handles just now', () => {
    expect(relativeTime(new Date(now - 20_000).toISOString(), now)).toBe(
      'agora'
    );
  });

  it('formats minutes, hours and days', () => {
    expect(relativeTime(new Date(now - 5 * 60_000).toISOString(), now)).toBe(
      'há 5m'
    );
    expect(relativeTime(new Date(now - 3 * 3_600_000).toISOString(), now)).toBe(
      'há 3h'
    );
    expect(
      relativeTime(new Date(now - 2 * 86_400_000).toISOString(), now)
    ).toBe('há 2d');
  });

  it('ignores invalid input', () => {
    expect(relativeTime('not-a-date', now)).toBe('');
  });
});

describe('plainText', () => {
  it('strips tags and collapses whitespace', () => {
    expect(plainText('<p>Olá <b>mundo</b></p>\n\n  fim')).toBe('Olá mundo fim');
  });

  it('handles empty values', () => {
    expect(plainText(null)).toBe('');
  });
});

describe('toParagraphs', () => {
  it('splits on block boundaries and decodes entities', () => {
    const result = toParagraphs('<p>Primeiro &amp; único</p><p>Segundo</p>');

    expect(result).toEqual(['Primeiro & único', 'Segundo']);
  });

  it('returns an empty list without content', () => {
    expect(toParagraphs(undefined)).toEqual([]);
  });
});

describe('readingMinutes', () => {
  it('never returns less than one minute', () => {
    expect(readingMinutes('palavra')).toBe(1);
  });

  it('rounds by 200 words per minute', () => {
    const text = Array.from({ length: 600 }, () => 'palavra').join(' ');
    expect(readingMinutes(text)).toBe(3);
  });
});
