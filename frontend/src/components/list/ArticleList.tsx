import type { Article } from '../../api/types';
import { relativeTime } from '../../lib/format';
import styles from './ArticleList.module.css';
import { ArticleRow } from './ArticleRow';

interface ArticleListProps {
  articles: Article[];
  feedTitles: Map<string, string>;
  total: number;
  lastSyncedAt: string | null;
  loading: boolean;
  error: string | null;
  selectedId?: string;
  filterLabel: string;
  onSelect: (articleId: string) => void;
  onToggleFavorite: (article: Article) => void;
  onRetry: () => void;
}

const SKELETON_ROWS = [1, 2, 3, 4, 5];

export function ArticleList({
  articles,
  feedTitles,
  total,
  lastSyncedAt,
  loading,
  error,
  selectedId,
  filterLabel,
  onSelect,
  onToggleFavorite,
  onRetry
}: ArticleListProps) {
  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <div>
          <h2 className={styles.title}>{filterLabel}</h2>
          <p className={styles.subtitle}>
            {loading ? 'Carregando…' : `${total} artigos`}
          </p>
        </div>
        <span className={styles.pill}>
          {lastSyncedAt
            ? `sincronizado ${relativeTime(lastSyncedAt)}`
            : 'nunca sincronizado'}
        </span>
      </header>

      {loading && (
        <div aria-busy="true" aria-label="Carregando artigos">
          {SKELETON_ROWS.map((row) => (
            <div key={row} className={styles.skeleton} />
          ))}
        </div>
      )}

      {!loading && error && (
        <div className={styles.error} role="alert">
          <p>{error}</p>
          <button type="button" className={styles.retry} onClick={onRetry}>
            Tentar novamente
          </button>
        </div>
      )}

      {!loading && !error && articles.length === 0 && (
        <p className={styles.empty}>Nenhum artigo encontrado.</p>
      )}

      {!loading && !error && articles.length > 0 && (
        <ul className={styles.list} aria-label="Lista de artigos">
          {articles.map((article) => (
            <ArticleRow
              key={article.id}
              article={article}
              feedTitle={feedTitles.get(article.feed_id) ?? 'Feed'}
              selected={selectedId === article.id}
              onSelect={() => onSelect(article.id)}
              onToggleFavorite={() => onToggleFavorite(article)}
            />
          ))}
        </ul>
      )}

      <footer className={styles.footer}>
        <span>
          {articles.length} artigos sincronizados
          <span className={styles.dotSeparator} aria-hidden="true">
            •
          </span>
          <kbd className={styles.kbd}>J/K</kbd> navegar
        </span>
        <span>
          Alternar Lido <kbd className={styles.kbd}>M</kbd>
        </span>
      </footer>
    </div>
  );
}
