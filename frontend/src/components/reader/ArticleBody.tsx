import { useMemo } from 'react';
import { useI18n } from '../../i18n';
import type { ContentBlock, InlineSpan } from '../../lib/articleContent';
import styles from './ArticleBody.module.css';

interface ArticleBodyProps {
  blocks: ContentBlock[];
}

/**
 * Content is immutable per article, so a position-based key is stable for the
 * lifetime of the render tree. Keys are precomputed to keep them out of JSX.
 */
function keyed<T>(items: T[], prefix: string): { key: string; item: T }[] {
  return items.map((item, position) => ({
    key: `${prefix}-${position}`,
    item
  }));
}

function Inline({ spans }: { spans: InlineSpan[] }) {
  const parts = keyed(spans, 's');

  return (
    <>
      {parts.map(({ key, item: span }) => {
        let content: React.ReactNode = span.text;

        if (span.code) {
          content = <code className={styles.code}>{span.text}</code>;
        }
        if (span.bold) {
          content = <strong>{content}</strong>;
        }
        if (span.italic) {
          content = <em>{content}</em>;
        }
        if (span.href) {
          content = (
            <a href={span.href} target="_blank" rel="noreferrer">
              {content}
            </a>
          );
        }

        return <span key={key}>{content}</span>;
      })}
    </>
  );
}

export function ArticleBody({ blocks }: ArticleBodyProps) {
  const { t } = useI18n();
  const parts = useMemo(() => keyed(blocks, 'b'), [blocks]);

  if (blocks.length === 0) {
    return <p>{t('reader.noContent')}</p>;
  }

  return (
    <>
      {parts.map(({ key, item: block }) => {
        switch (block.type) {
          case 'heading': {
            const Tag = `h${block.level}` as 'h2' | 'h3' | 'h4';
            return (
              <Tag key={key} className={styles[`heading${block.level}`]}>
                <Inline spans={block.spans} />
              </Tag>
            );
          }
          case 'list': {
            const Tag = block.ordered ? 'ol' : 'ul';
            return (
              <Tag key={key} className={styles.list}>
                {keyed(block.items, 'li').map(({ key: itemKey, item }) => (
                  <li key={itemKey}>
                    <Inline spans={item} />
                  </li>
                ))}
              </Tag>
            );
          }
          case 'quote':
            return (
              <blockquote key={key} className={styles.quote}>
                <Inline spans={block.spans} />
              </blockquote>
            );
          case 'code':
            return (
              <pre key={key} className={styles.pre}>
                <code>{block.text}</code>
              </pre>
            );
          case 'image':
            return (
              <img
                key={key}
                className={styles.image}
                src={block.src}
                alt={block.alt}
                loading="lazy"
                referrerPolicy="no-referrer"
              />
            );
          case 'divider':
            return <hr key={key} className={styles.divider} />;
          default:
            return (
              <p key={key}>
                <Inline spans={block.spans} />
              </p>
            );
        }
      })}
    </>
  );
}
