import { type ArticleFilters, listArticles } from '../api/articles';
import type { Article, ArticleList } from '../api/types';
import { type Resource, useResource } from './useResource';

export function useArticles(
  filters: ArticleFilters = {},
  observe?: (items: Article[]) => void
): Resource<ArticleList> {
  return useResource(
    () => listArticles(filters),
    JSON.stringify(filters),
    observe && ((data) => observe(data.items))
  );
}
