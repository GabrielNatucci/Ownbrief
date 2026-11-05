import { type ArticleFilters, listArticles } from '../api/articles';
import type { ArticleList } from '../api/types';
import { type Resource, useResource } from './useResource';

export function useArticles(
  filters: ArticleFilters = {}
): Resource<ArticleList> {
  return useResource(() => listArticles(filters), JSON.stringify(filters));
}
