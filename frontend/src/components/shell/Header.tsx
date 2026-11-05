import { relativeTime } from '../../lib/format';
import { type ArticleFilter, FILTERS } from '../../lib/query';
import { PanelIcon, SearchIcon, SyncIcon } from '../ui/icons';
import styles from './Header.module.css';

export interface HeaderProps {
  filter: ArticleFilter;
  onFilterChange: (filter: ArticleFilter) => void;
  query: string;
  onQueryChange: (value: string) => void;
  onSync: () => void;
  syncing: boolean;
  lastSyncedAt: string | null;
  searchInputRef?: React.RefObject<HTMLInputElement>;
}

const SEGMENTS = FILTERS.filter((item) => item.value !== 'today');

export function Header({
  filter,
  onFilterChange,
  query,
  onQueryChange,
  onSync,
  syncing,
  lastSyncedAt,
  searchInputRef
}: HeaderProps) {
  return (
    <div className={styles.header}>
      <button
        type="button"
        className={styles.iconButton}
        aria-label="Recolher painel"
      >
        <PanelIcon />
      </button>

      <div className={styles.center}>
        <fieldset className={styles.segment} aria-label="Filtro de artigos">
          {SEGMENTS.map((item) => (
            <button
              key={item.value}
              type="button"
              className={`${styles.segmentButton} ${
                filter === item.value ? styles.segmentActive : ''
              }`}
              aria-pressed={filter === item.value}
              onClick={() => onFilterChange(item.value)}
            >
              {item.label}
            </button>
          ))}
        </fieldset>

        <button
          type="button"
          className={styles.sync}
          onClick={onSync}
          disabled={syncing}
        >
          <SyncIcon className={syncing ? styles.spin : styles.syncIcon} />
          {syncing ? 'Sincronizando…' : 'Sincronizar'}
        </button>
      </div>

      <div className={styles.right}>
        <div className={styles.search}>
          <SearchIcon className={styles.searchIcon} />
          <input
            ref={searchInputRef}
            className={styles.input}
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder="Buscar artigos..."
            aria-label="Buscar artigos"
          />
          <kbd className={styles.kbd}>⌘K</kbd>
        </div>
        <span className={styles.syncedAt}>
          {lastSyncedAt
            ? `sincronizado ${relativeTime(lastSyncedAt)}`
            : 'nunca sincronizado'}
        </span>
      </div>
    </div>
  );
}
