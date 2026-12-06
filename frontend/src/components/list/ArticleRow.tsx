import { useEffect, useRef } from 'react';
import type { Article } from '../../api/types';
import { useI18n } from '../../i18n';
import { plainText } from '../../lib/format';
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
  favoriteBusy?: boolean;
}

export function ArticleRow({
  article,
  feedTitle,
  selected,
  onSelect,
  onToggleFavorite,
  favoriteBusy = false
}: ArticleRowProps) {
  const { t, formatRelative } = useI18n();
  const rowRef = useRef<HTMLLIElement>(null);
  const monogram = feedMonogram(feedTitle);

  useEffect(() => {
    if (!selected || window.matchMedia('(max-width: 819px)').matches) {
      return;
    }
    const reduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    rowRef.current?.scrollIntoView({
      block: 'nearest',
      behavior: reduced ? 'auto' : 'smooth'
    });
  }, [selected]);
  const excerpt = plainText(article.description || article.content).slice(
    0,
    180
  );

  return (
    <li
      ref={rowRef}
      className={`${styles.row} ${selected ? styles.selected : ''}`}
      data-unread={article.is_read ? undefined : 'true'}
    >
      <button
        type="button"
        className={styles.rowButton}
        data-article-id={article.id}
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
            {formatRelative(article.published_at)}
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
            ? t('common.removeFavorite')
            : t('common.addFavorite')
        }
        aria-pressed={article.is_favorite}
        aria-disabled={favoriteBusy}
        onClick={onToggleFavorite}
      >
        <StarIcon filled={article.is_favorite} />
      </button>
    </li>
  );
}
