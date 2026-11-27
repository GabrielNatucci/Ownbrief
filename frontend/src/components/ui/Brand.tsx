import { useI18n } from '../../i18n';
import styles from './Brand.module.css';

/**
 * Wordmark and signature mark. The glyph is the "signal": three bars that
 * shorten like a brief, the last one in the lime accent.
 */
export function Brand() {
  const { t } = useI18n();

  return (
    <div className={styles.brand}>
      <svg
        className={styles.mark}
        viewBox="0 0 32 32"
        width="22"
        height="22"
        aria-hidden="true"
        focusable="false"
      >
        <rect width="32" height="32" rx="8" fill="var(--color-brand)" />
        <g fill="#ffffff">
          <rect x="8" y="9" width="16" height="3.4" rx="1.7" />
          <rect x="8" y="15.3" width="11" height="3.4" rx="1.7" />
        </g>
        <rect x="8" y="21.6" width="6" height="3.4" rx="1.7" fill="#c6f24e" />
      </svg>

      <span className={styles.text}>
        <span className={styles.wordmark}>{t('brand.name')}</span>
        <span className={styles.tagline}>{t('brand.tagline')}</span>
      </span>
    </div>
  );
}
