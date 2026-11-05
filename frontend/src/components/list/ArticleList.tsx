import type { Article } from '../../api/types';
import { useI18n } from '../../i18n';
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
  title: string;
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
  title,
  onSelect,
  onToggleFavorite,
  onRetry
}: ArticleListProps) {
  const { t, plural, formatRelative } = useI18n();

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <div>
          <h2 className={styles.title}>{title}</h2>
          <p className={styles.subtitle}>
            {loading
              ? t('common.loading')
              : plural('list.articlesCount', total)}
          </p>
        </div>
        <span className={styles.pill}>
          {lastSyncedAt
            ? t('list.syncedAt', { when: formatRelative(lastSyncedAt) })
            : t('list.neverSynced')}
        </span>
      </header>

      {loading && (
        <div aria-busy="true" aria-label={t('list.loading')}>
          {SKELETON_ROWS.map((row) => (
            <div key={row} className={styles.skeleton} />
          ))}
        </div>
      )}

      {!loading && error && (
        <div className={styles.error} role="alert">
          <p>{error}</p>
          <button type="button" className={styles.retry} onClick={onRetry}>
            {t('common.retry')}
          </button>
        </div>
      )}

      {!loading && !error && articles.length === 0 && (
        <p className={styles.empty}>{t('list.empty')}</p>
      )}

      {!loading && !error && articles.length > 0 && (
        <ul className={styles.list} aria-label={t('list.listLabel')}>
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
          {plural('list.syncedCount', articles.length)}
          <span className={styles.dotSeparator} aria-hidden="true">
            •
          </span>
          <kbd className={styles.kbd}>J/K</kbd> {t('list.navigate')}
        </span>
        <span>
          {t('list.toggleRead')} <kbd className={styles.kbd}>M</kbd>
        </span>
      </footer>
    </div>
  );
}
