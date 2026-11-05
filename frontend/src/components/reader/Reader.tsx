import { useState } from 'react';
import type { Article } from '../../api/types';
import type { TextScale } from '../../hooks/useTextScale';
import { formatDateTime, readingMinutes, toParagraphs } from '../../lib/format';
import { feedMonogram } from '../../lib/monogram';
import { Monogram } from '../ui/Monogram';
import { StarIcon, TextSizeIcon } from '../ui/icons';
import styles from './Reader.module.css';

interface ReaderProps {
  article: Article;
  feedTitle: string;
  feedSiteUrl: string | null;
  scale: TextScale;
  onCycleScale: () => void;
  onToggleFavorite: () => void;
  onBack?: () => void;
}

function siteName(url: string | null, fallback: string): string {
  if (!url) {
    return fallback;
  }
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return fallback;
  }
}

export function Reader({
  article,
  feedTitle,
  feedSiteUrl,
  scale,
  onCycleScale,
  onToggleFavorite,
  onBack
}: ReaderProps) {
  const [copied, setCopied] = useState(false);
  const monogram = feedMonogram(feedTitle);
  const paragraphs = toParagraphs(article.content || article.description);
  const minutes = readingMinutes(paragraphs.join(' '));
  const site = siteName(feedSiteUrl, feedTitle);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(article.link);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <article className={styles.reader}>
      <div className={styles.toolbar}>
        {onBack && (
          <button
            type="button"
            className={styles.back}
            aria-label="Voltar para a lista"
            onClick={onBack}
          >
            ‹
          </button>
        )}
        <span className={styles.feedChip}>{feedTitle}</span>
        <span className={styles.readingTime}>
          {formatDateTime(article.published_at)} · {minutes} min de leitura
        </span>

        <div className={styles.actions}>
          <button
            type="button"
            className={`${styles.iconButton} ${
              article.is_favorite ? styles.favorite : ''
            }`}
            aria-label={
              article.is_favorite
                ? 'Remover dos favoritos'
                : 'Adicionar aos favoritos'
            }
            aria-pressed={article.is_favorite}
            onClick={onToggleFavorite}
          >
            <StarIcon filled={article.is_favorite} size={15} />
          </button>

          <button
            type="button"
            className={styles.iconButton}
            aria-label={`Tamanho do texto: ${scale}`}
            onClick={onCycleScale}
          >
            <TextSizeIcon />
          </button>

          <a
            className={styles.iconButton}
            href={article.link}
            target="_blank"
            rel="noreferrer"
            aria-label="Abrir no site"
          >
            <ExternalIcon />
          </a>
        </div>
      </div>

      <div className={styles.scroll}>
        <h1 className={styles.title}>{article.title}</h1>

        <div className={styles.meta}>
          <Monogram initials={monogram.initials} color={monogram.color} />
          <span className={styles.feedName}>{feedTitle}</span>
          {article.author && (
            <>
              <span aria-hidden="true">•</span>
              <span>{article.author}</span>
            </>
          )}
          <a
            className={styles.siteLink}
            href={feedSiteUrl ?? article.link}
            target="_blank"
            rel="noreferrer"
          >
            {site} ↗
          </a>
        </div>

        <div className={`${styles.body} ${styles[scale]}`}>
          {paragraphs.length === 0 && (
            <p>Este feed não publica resumo nem conteúdo.</p>
          )}
          {paragraphs.map((paragraph, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: static feed content, never reordered
            <p key={index}>{paragraph}</p>
          ))}
        </div>

        <footer className={styles.footer}>
          <span>Feed RSS original verificado via HTTPS</span>
          <button type="button" className={styles.copy} onClick={copyLink}>
            {copied ? 'Link copiado' : 'Copiar Link do Artigo'}
          </button>
        </footer>
      </div>
    </article>
  );
}

function ExternalIcon() {
  return (
    <svg
      width={14}
      height={14}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M6.5 3.5H3.5v9h9v-3" />
      <path d="M9.5 3h3.5v3.5M13 3L8 8" />
    </svg>
  );
}
