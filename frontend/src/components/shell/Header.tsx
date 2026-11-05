import { relativeTime } from '../../lib/format';
import { type ArticleFilter, FILTERS } from '../../lib/query';
import { CheckAllIcon, PanelIcon, SearchIcon, SyncIcon } from '../ui/icons';
import styles from './Header.module.css';

export interface HeaderProps {
  filter: ArticleFilter;
  onFilterChange: (filter: ArticleFilter) => void;
  query: string;
  onQueryChange: (value: string) => void;
  onSync: () => void;
  syncing: boolean;
  lastSyncedAt: string | null;
  online?: boolean;
  markAllBusy?: boolean;
  markAllDisabled?: boolean;
  markAllHint?: string;
  onMarkAllRead?: () => void;
  sidebarOpen?: boolean;
  onToggleSidebar?: () => void;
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
  online = true,
  markAllBusy = false,
  markAllDisabled = false,
  markAllHint,
  onMarkAllRead,
  sidebarOpen = false,
  onToggleSidebar,
  searchInputRef
}: HeaderProps) {
  return (
    <div className={styles.header}>
      <button
        type="button"
        className={styles.iconButton}
        aria-label={sidebarOpen ? 'Recolher painel' : 'Abrir painel'}
        aria-expanded={sidebarOpen}
        aria-controls="app-sidebar"
        onClick={onToggleSidebar}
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

        {onMarkAllRead && (
          <button
            type="button"
            className={styles.iconButton}
            aria-label="Marcar todos como lidos"
            title={markAllHint}
            disabled={markAllDisabled || markAllBusy}
            onClick={onMarkAllRead}
          >
            <CheckAllIcon />
          </button>
        )}

        {!online && <span className={styles.offline}>API offline</span>}
        <span className={styles.syncedAt}>
          {lastSyncedAt
            ? `sincronizado ${relativeTime(lastSyncedAt)}`
            : 'nunca sincronizado'}
        </span>
      </div>
    </div>
  );
}
