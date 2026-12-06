import { useI18n } from '../../i18n';
import { type ArticleFilter, FILTERS } from '../../lib/query';
import { AnimatedThemeToggler } from '../ui/AnimatedThemeToggler';
import { LanguageMenu } from '../ui/LanguageMenu';
import { CheckAllIcon, PanelIcon, SearchIcon, SyncIcon } from '../ui/icons';
import styles from './Header.module.css';

export interface HeaderProps {
  filter: ArticleFilter;
  onFilterChange: (filter: ArticleFilter) => void;
  query: string;
  onQueryChange: (value: string) => void;
  onSync: () => void;
  syncing: boolean;
  online?: boolean;
  markAllBusy?: boolean;
  markAllDisabled?: boolean;
  markAllHint?: string;
  onMarkAllRead?: () => void;
  sidebarOpen?: boolean;
  drawerOpen?: boolean;
  onToggleSidebar?: () => void;
  searchInputRef?: React.RefObject<HTMLInputElement>;
}

const SEGMENTS = FILTERS.filter((value) => value !== 'today');

export function Header({
  filter,
  onFilterChange,
  query,
  onQueryChange,
  onSync,
  syncing,
  online = true,
  markAllBusy = false,
  markAllDisabled = false,
  markAllHint,
  onMarkAllRead,
  sidebarOpen = false,
  drawerOpen = false,
  onToggleSidebar,
  searchInputRef
}: HeaderProps) {
  const { t } = useI18n();
  const covered = drawerOpen ? { inert: '' } : {};

  return (
    <div className={styles.header}>
      <div className={styles.left}>
        <button
          type="button"
          className={styles.panelButton}
          aria-expanded={sidebarOpen}
          aria-controls="app-sidebar"
          onClick={onToggleSidebar}
        >
          <PanelIcon size={16} />
          <span className={`visually-hidden ${styles.panelLabel}`}>
            {t(sidebarOpen ? 'header.panel.close' : 'header.panel.open')}
          </span>
          <span className={styles.menuLabel}>
            {t(sidebarOpen ? 'header.list' : 'header.menu')}
          </span>
        </button>
      </div>

      <div className={styles.center} {...covered}>
        <fieldset
          className={styles.segment}
          aria-label={t('filters.groupLabel')}
        >
          {SEGMENTS.map((value) => (
            <button
              key={value}
              type="button"
              className={`${styles.segmentButton} ${
                filter === value ? styles.segmentActive : ''
              }`}
              aria-pressed={filter === value}
              onClick={() => onFilterChange(value)}
            >
              {t(`filters.${value}`)}
            </button>
          ))}
        </fieldset>

        <button
          type="button"
          className={styles.sync}
          onClick={onSync}
          disabled={syncing}
          aria-label={t(syncing ? 'header.syncing' : 'header.sync')}
          title={t('header.sync')}
        >
          <SyncIcon
            className={syncing ? styles.spin : styles.syncIcon}
            size={13}
          />
          <span>{t(syncing ? 'header.syncing' : 'header.sync')}</span>
        </button>
      </div>

      <div className={styles.right} {...covered}>
        {!online && (
          <span className={styles.offline}>{t('header.offline')}</span>
        )}

        <div className={styles.search}>
          <SearchIcon className={styles.searchIcon} size={11} />
          <input
            ref={searchInputRef}
            className={styles.input}
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder={t('header.searchPlaceholder')}
            aria-label={t('header.searchLabel')}
          />
          <kbd className={styles.kbd}>⌘K</kbd>
        </div>

        <span className={styles.divider} aria-hidden="true" />

        <div className={styles.controls}>
          {onMarkAllRead && (
            <button
              type="button"
              className={styles.checkButton}
              aria-label={t('header.markAll')}
              title={markAllHint}
              disabled={markAllDisabled || markAllBusy}
              onClick={onMarkAllRead}
            >
              <CheckAllIcon size={15} />
            </button>
          )}

          <AnimatedThemeToggler />

          <LanguageMenu />
        </div>
      </div>
    </div>
  );
}
