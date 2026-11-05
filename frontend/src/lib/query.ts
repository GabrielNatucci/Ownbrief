import type { ArticleFilters } from '../api/articles';
import { toIsoUtc } from '../api/client';

export type ArticleFilter = 'unread' | 'all' | 'favorites' | 'today';

export interface ArticleViewState {
  filter: ArticleFilter;
  feedId?: string;
  folderId?: string;
  q: string;
  articleId?: string;
}

export const FILTERS: ArticleFilter[] = ['unread', 'all', 'favorites', 'today'];

export function parseViewState(search: string): ArticleViewState {
  const params = new URLSearchParams(search);
  const raw = params.get('filter');
  const filter = FILTERS.includes(raw as ArticleFilter)
    ? (raw as ArticleFilter)
    : 'unread';

  return {
    filter,
    feedId: params.get('feed') ?? undefined,
    folderId: params.get('folder') ?? undefined,
    q: params.get('q') ?? '',
    articleId: params.get('article') ?? undefined
  };
}

export function toSearchString(state: Partial<ArticleViewState>): string {
  const params = new URLSearchParams();

  if (state.filter && state.filter !== 'unread') {
    params.set('filter', state.filter);
  }
  if (state.feedId) {
    params.set('feed', state.feedId);
  }
  if (state.folderId) {
    params.set('folder', state.folderId);
  }
  if (state.q) {
    params.set('q', state.q);
  }
  if (state.articleId) {
    params.set('article', state.articleId);
  }

  const query = params.toString();
  return query ? `?${query}` : '';
}

export function startOfTodayUtc(now = new Date()): string {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  return toIsoUtc(start);
}

export function toArticleFilters(state: ArticleViewState): ArticleFilters {
  const filters: ArticleFilters = {
    feedId: state.feedId,
    folderId: state.folderId,
    q: state.q.trim() || undefined
  };

  if (state.filter === 'unread') {
    filters.isRead = false;
  }
  if (state.filter === 'favorites') {
    filters.isFavorite = true;
  }
  if (state.filter === 'today') {
    filters.publishedSince = startOfTodayUtc();
  }

  return filters;
}
