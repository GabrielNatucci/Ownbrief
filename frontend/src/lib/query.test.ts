import { describe, expect, it } from 'vitest';
import {
  filterLabel,
  parseViewState,
  startOfTodayUtc,
  toArticleFilters,
  toSearchString
} from './query';

describe('parseViewState', () => {
  it('defaults to unread and empty filters', () => {
    expect(parseViewState('')).toEqual({
      filter: 'unread',
      feedId: undefined,
      folderId: undefined,
      q: '',
      articleId: undefined
    });
  });

  it('reads filter, scope and selection', () => {
    const state = parseViewState(
      '?filter=favorites&feed=abc&q=python&article=xyz'
    );

    expect(state.filter).toBe('favorites');
    expect(state.feedId).toBe('abc');
    expect(state.q).toBe('python');
    expect(state.articleId).toBe('xyz');
  });

  it('falls back to unread when the filter is unknown', () => {
    expect(parseViewState('?filter=whatever').filter).toBe('unread');
  });
});

describe('toSearchString', () => {
  it('omits the default filter', () => {
    expect(toSearchString({ filter: 'unread' })).toBe('');
  });

  it('serialises scope and selection', () => {
    expect(
      toSearchString({
        filter: 'all',
        folderId: 'f1',
        q: 'rss',
        articleId: 'a1'
      })
    ).toBe('?filter=all&folder=f1&q=rss&article=a1');
  });
});

describe('toArticleFilters', () => {
  it('maps unread to isRead=false', () => {
    expect(toArticleFilters({ filter: 'unread', q: '' }).isRead).toBe(false);
  });

  it('maps favorites to isFavorite=true', () => {
    expect(toArticleFilters({ filter: 'favorites', q: '' }).isFavorite).toBe(
      true
    );
  });

  it('maps today to a start-of-day timestamp', () => {
    const { publishedSince } = toArticleFilters({ filter: 'today', q: '' });

    expect(publishedSince).toBe(startOfTodayUtc());
    expect(publishedSince?.endsWith('Z')).toBe(true);
  });

  it('trims the query and drops it when empty', () => {
    expect(toArticleFilters({ filter: 'all', q: '  ' }).q).toBeUndefined();
    expect(toArticleFilters({ filter: 'all', q: ' rss ' }).q).toBe('rss');
  });
});

describe('filterLabel', () => {
  it('returns the human label', () => {
    expect(filterLabel('unread')).toBe('Não Lidos');
    expect(filterLabel('today')).toBe('Hoje');
  });
});
