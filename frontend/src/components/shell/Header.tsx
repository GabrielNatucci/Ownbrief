import { type ArticleFilter, FILTERS } from '../../lib/query';
import { AnimatedThemeToggler } from '../ui/AnimatedThemeToggler';
import {
  CheckAllIcon,
  ChevronDownIcon,
  GlobeIcon,
  PanelIcon,
  SearchIcon,
  SyncIcon
} from '../ui/icons';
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
      <div
        className={`${styles.left} ${sidebarOpen ? '' : styles.leftCollapsed}`}
      >
        <button
          type="button"
          className={styles.panelButton}
          aria-label={sidebarOpen ? 'Recolher painel' : 'Abrir painel'}
          aria-expanded={sidebarOpen}
          aria-controls="app-sidebar"
          onClick={onToggleSidebar}
        >
          <PanelIcon size={16} />
        </button>
      </div>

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
          <SyncIcon
            className={syncing ? styles.spin : styles.syncIcon}
            size={13}
          />
          {syncing ? 'Sincronizando…' : 'Sincronizar'}
        </button>
      </div>

      <div className={styles.right}>
        {!online && <span className={styles.offline}>API offline</span>}

        <div className={styles.search}>
          <SearchIcon className={styles.searchIcon} size={11} />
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

        <AnimatedThemeToggler />

        <span className={styles.divider} aria-hidden="true" />

        {onMarkAllRead && (
          <button
            type="button"
            className={styles.checkButton}
            aria-label="Marcar todos como lidos"
            title={markAllHint}
            disabled={markAllDisabled || markAllBusy}
            onClick={onMarkAllRead}
          >
            <CheckAllIcon size={15} />
          </button>
        )}

        <button
          type="button"
          className={styles.language}
          aria-label="Idioma: português"
        >
          <GlobeIcon size={13} />
          <span className={styles.languageCode}>PT</span>
          <ChevronDownIcon size={7} />
        </button>
      </div>
    </div>
  );
}
