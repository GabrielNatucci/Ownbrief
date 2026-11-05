import { describe, expect, it } from 'vitest';
import {
  detectLocale,
  formatDateTime,
  formatRelative,
  translate,
  translatePlural
} from './index';

describe('translate', () => {
  it('returns the locale string', () => {
    expect(translate('pt-BR', 'filters.unread')).toBe('Não Lidos');
    expect(translate('en', 'filters.unread')).toBe('Unread');
    expect(translate('es', 'filters.unread')).toBe('No leídos');
  });

  it('interpolates params', () => {
    expect(translate('en', 'list.syncedAt', { when: '2m ago' })).toBe(
      'synced 2m ago'
    );
  });

  it('falls back to english and then to the key', () => {
    expect(translate('es', 'unknown.key')).toBe('unknown.key');
  });
});

describe('translatePlural', () => {
  it('uses the one form for a single item', () => {
    expect(translatePlural('en', 'list.articlesCount', 1)).toBe('1 article');
    expect(translatePlural('pt-BR', 'list.articlesCount', 1)).toBe('1 artigo');
  });

  it('uses the other form otherwise', () => {
    expect(translatePlural('en', 'list.articlesCount', 7)).toBe('7 articles');
    expect(translatePlural('es', 'list.articlesCount', 0)).toBe('0 artículos');
  });
});

describe('detectLocale', () => {
  it('honours the stored locale', () => {
    localStorage.setItem('locale', 'es');
    expect(detectLocale()).toBe('es');
  });

  it('falls back to the browser language', () => {
    localStorage.removeItem('locale');
    Object.defineProperty(window.navigator, 'language', {
      value: 'pt-BR',
      configurable: true
    });
    expect(detectLocale()).toBe('pt-BR');
  });

  it('defaults to english', () => {
    localStorage.removeItem('locale');
    Object.defineProperty(window.navigator, 'language', {
      value: 'de-DE',
      configurable: true
    });
    expect(detectLocale()).toBe('en');
  });
});

describe('formatters', () => {
  const now = new Date('2026-11-05T12:00:00Z').getTime();

  it('formats relative time per locale', () => {
    const fiveMinutesAgo = new Date(now - 5 * 60_000).toISOString();

    expect(formatRelative('pt-BR', fiveMinutesAgo, now)).toBe('há 5min');
    expect(formatRelative('en', fiveMinutesAgo, now)).toBe('5m ago');
    expect(formatRelative('es', fiveMinutesAgo, now)).toBe('hace 5min');
  });

  it('formats just now and days', () => {
    expect(formatRelative('en', new Date(now - 5_000).toISOString(), now)).toBe(
      'just now'
    );
    expect(
      formatRelative('en', new Date(now - 2 * 86_400_000).toISOString(), now)
    ).toBe('2d ago');
  });

  it('formats dates with the locale', () => {
    expect(formatDateTime('en', '2026-11-05T12:00:00Z')).toMatch(/11\/05/);
  });
});
