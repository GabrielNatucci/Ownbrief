import { buildQuery, request } from './client';
import type { Article, ArticleList, UUID } from './types';

export interface ArticleFilters {
  feedId?: UUID;
  folderId?: UUID;
  isRead?: boolean;
  isFavorite?: boolean;
  q?: string;
  publishedSince?: string;
  publishedUntil?: string;
  limit?: number;
  offset?: number;
}

export interface ReadAllScope {
  feed_id?: UUID;
  folder_id?: UUID;
  article_ids?: UUID[];
}

export function listArticles(
  filters: ArticleFilters = {}
): Promise<ArticleList> {
  const query = buildQuery({
    feed_id: filters.feedId,
    folder_id: filters.folderId,
    is_read: filters.isRead,
    is_favorite: filters.isFavorite,
    q: filters.q,
    published_since: filters.publishedSince,
    published_until: filters.publishedUntil,
    limit: filters.limit,
    offset: filters.offset
  });

  return request<ArticleList>(`/articles${query}`);
}

export function getArticle(articleId: UUID): Promise<Article> {
  return request<Article>(`/articles/${articleId}`);
}

export function setRead(articleId: UUID, isRead: boolean): Promise<Article> {
  return request<Article>(`/articles/${articleId}/read`, {
    method: 'PATCH',
    body: JSON.stringify({ is_read: isRead })
  });
}

export function setFavorite(
  articleId: UUID,
  isFavorite: boolean
): Promise<Article> {
  return request<Article>(`/articles/${articleId}/favorite`, {
    method: 'PATCH',
    body: JSON.stringify({ is_favorite: isFavorite })
  });
}

interface ReadAllResult {
  updated: number;
  // Older servers return only the count.
  updated_article_ids?: UUID[];
  updated_article_revisions?: Record<UUID, number>;
}

export function markAllRead(scope: ReadAllScope): Promise<ReadAllResult> {
  return request<ReadAllResult>('/articles/read-all', {
    method: 'POST',
    body: JSON.stringify(scope)
  });
}
