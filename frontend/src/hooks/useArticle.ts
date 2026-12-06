import { getArticle } from '../api/articles';
import type { Article } from '../api/types';
import { type Resource, useResource } from './useResource';

/** Fetches a single article when it is not present in the current page. */
export function useArticle(
  articleId?: string,
  observe?: (items: Article[]) => void
): Resource<Article | null> {
  const key = articleId ?? 'none';
  return useResource(
    async () => (articleId ? getArticle(articleId) : null),
    key,
    observe &&
      ((article) => {
        if (article) observe([article]);
      })
  );
}
