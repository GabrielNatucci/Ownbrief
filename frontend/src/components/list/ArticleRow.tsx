import type { Article } from '../../api/types';
import { plainText, relativeTime } from '../../lib/format';
import { feedMonogram } from '../../lib/monogram';
import { Monogram } from '../ui/Monogram';
import { StarIcon } from '../ui/icons';
import styles from './ArticleRow.module.css';

interface ArticleRowProps {
  article: Article;
  feedTitle: string;
  selected: boolean;
  onSelect: () => void;
  onToggleFavorite: () => void;
}

export function ArticleRow({
  article,
  feedTitle,
  selected,
  onSelect,
  onToggleFavorite
}: ArticleRowProps) {
  const monogram = feedMonogram(feedTitle);
  const excerpt = plainText(article.description || article.content).slice(
    0,
    180
  );

  return (
    <li
      className={`${styles.row} ${selected ? styles.selected : ''}`}
      data-unread={article.is_read ? undefined : 'true'}
    >
      <button
        type="button"
        className={styles.rowButton}
        aria-current={selected ? 'true' : undefined}
        onClick={onSelect}
      >
        <span className={styles.meta}>
          {!article.is_read && (
            <span className={styles.dot} aria-hidden="true" />
          )}
          <Monogram initials={monogram.initials} color={monogram.color} />
          <span className={styles.feed}>{feedTitle}</span>
          <span className={styles.separator} aria-hidden="true">
            •
          </span>
          <span className={styles.time}>
            {relativeTime(article.published_at)}
          </span>
        </span>

        <span className={styles.title}>{article.title}</span>
        {excerpt && <span className={styles.excerpt}>{excerpt}</span>}
      </button>

      <button
        type="button"
        className={`${styles.star} ${article.is_favorite ? styles.starActive : ''}`}
        aria-label={
          article.is_favorite
            ? 'Remover dos favoritos'
            : 'Adicionar aos favoritos'
        }
        aria-pressed={article.is_favorite}
        onClick={onToggleFavorite}
      >
        <StarIcon filled={article.is_favorite} />
      </button>
    </li>
  );
}
