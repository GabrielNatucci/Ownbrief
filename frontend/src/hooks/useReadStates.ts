import { useCallback, useState } from 'react';
import type { Article } from '../api/types';

type ReadObservation = Pick<Article, 'id' | 'is_read' | 'read_revision'>;
type ReadState = { is_read: boolean; read_revision: number };

/** Reading status is shared across the list, detail, and mutation responses. */
export function useReadStates() {
  const [states, setStates] = useState(() => new Map<string, ReadState>());

  const observe = useCallback((articles: readonly ReadObservation[]) => {
    setStates((current) => {
      let next = current;
      for (const { id, is_read, read_revision } of articles) {
        const known = next.get(id);
        if (
          read_revision === undefined ||
          (known && known.read_revision >= read_revision)
        ) {
          continue;
        }
        if (next === current) next = new Map(current);
        next.set(id, { is_read, read_revision });
      }
      return next;
    });
  }, []);

  const reconcile = (article: Article) => {
    const state = states.get(article.id);
    if (
      !state ||
      (article.read_revision ?? -1) > state.read_revision ||
      (article.read_revision === state.read_revision &&
        article.is_read === state.is_read)
    ) {
      return article;
    }
    return { ...article, ...state };
  };

  return { observe, reconcile };
}
