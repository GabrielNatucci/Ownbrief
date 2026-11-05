import { feedMonogram } from '../../lib/monogram';
import { FILTERS } from '../../lib/query';
import { CountBadge } from '../ui/CountBadge';
import { Monogram } from '../ui/Monogram';
import {
  AllArticlesIcon,
  CalendarIcon,
  FolderIcon,
  GearIcon,
  PlusCircleIcon,
  StarIcon,
  UnreadIcon
} from '../ui/icons';
import styles from './Sidebar.module.css';
import type { SidebarProps } from './types';

const FILTER_ICONS = {
  unread: UnreadIcon,
  all: AllArticlesIcon,
  favorites: StarIcon,
  today: CalendarIcon
};

const FILTER_ICON_CLASS = {
  unread: styles.iconUnread,
  all: styles.iconPurple,
  favorites: styles.iconFavorite,
  today: styles.iconGreen
};

const SKELETON_ROWS = [1, 2, 3, 4, 5];

export function Sidebar({
  stats,
  folders,
  feeds,
  activeFilter,
  activeFolderId,
  activeFeedId,
  loading,
  error,
  todayCount = 0,
  onFilterChange,
  onFolderSelect,
  onFeedSelect,
  onAddFeed,
  onRetry
}: SidebarProps) {
  const activeFeeds = feeds.length;

  const filterCounts: Record<string, number> = {
    unread: stats?.unread ?? 0,
    all: stats?.articles ?? 0,
    favorites: stats?.favorites ?? 0,
    today: todayCount
  };

  const noFeedOrFolder =
    activeFeedId === undefined && activeFolderId === undefined;

  return (
    <nav className={styles.sidebar} aria-label="Navegação">
      <div className={styles.scroll}>
        <section className={styles.group} aria-label="Filtros">
          <h2 className={styles.groupTitle}>Filtros</h2>
          <ul className={styles.list}>
            {FILTERS.map((item) => {
              const Icon = FILTER_ICONS[item.value];
              const isActive = noFeedOrFolder && activeFilter === item.value;
              const count = filterCounts[item.value] ?? 0;

              return (
                <li key={item.value}>
                  <button
                    type="button"
                    className={`${styles.item} ${isActive ? styles.active : ''}`}
                    aria-current={isActive ? 'true' : undefined}
                    aria-label={`${item.sidebarLabel}, ${count} artigos`}
                    onClick={() => onFilterChange(item.value)}
                  >
                    <Icon
                      className={`${styles.icon} ${FILTER_ICON_CLASS[item.value]}`}
                    />
                    <span className={styles.name}>{item.sidebarLabel}</span>
                    <CountBadge
                      count={count}
                      accent={item.value === 'unread' && isActive}
                    />
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <section className={styles.group} aria-label="Feeds">
          <div className={styles.groupHeader}>
            <h2 className={styles.groupTitle}>Feeds</h2>
            <span className={styles.groupMeta}>{activeFeeds} ativos</span>
          </div>

          {loading && (
            <div aria-busy="true" aria-label="Carregando feeds">
              {SKELETON_ROWS.map((row) => (
                <div key={row} className={styles.skeletonRow} />
              ))}
            </div>
          )}

          {!loading && error && (
            <div className={styles.errorBox} role="alert">
              <p>{error}</p>
              <button type="button" className={styles.retry} onClick={onRetry}>
                Tentar novamente
              </button>
            </div>
          )}

          {!loading && !error && feeds.length === 0 && (
            <p className={styles.empty}>Nenhum feed cadastrado.</p>
          )}

          {!loading && !error && feeds.length > 0 && (
            <ul className={styles.list}>
              {feeds.map((feed) => {
                const monogram = feedMonogram(feed.title);
                const isActive = activeFeedId === feed.id;

                return (
                  <li key={feed.id}>
                    <button
                      type="button"
                      className={`${styles.item} ${isActive ? styles.active : ''}`}
                      aria-current={isActive ? 'true' : undefined}
                      aria-label={`${feed.title}, ${feed.unread_count} não lidos`}
                      onClick={() =>
                        onFeedSelect(isActive ? undefined : feed.id)
                      }
                    >
                      <Monogram
                        initials={monogram.initials}
                        color={monogram.color}
                      />
                      <span
                        className={`${styles.name} ${feed.last_error ? styles.muted : ''}`}
                      >
                        {feed.title}
                      </span>
                      <CountBadge count={feed.unread_count} />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className={styles.group} aria-label="Pastas">
          <h2 className={styles.groupTitle}>Pastas</h2>

          {folders.length === 0 && !loading && (
            <p className={styles.empty}>Nenhuma pasta criada.</p>
          )}

          {folders.length > 0 && (
            <ul className={styles.list}>
              {folders.map((folder) => {
                const isActive = activeFolderId === folder.id;

                return (
                  <li key={folder.id}>
                    <button
                      type="button"
                      className={`${styles.item} ${isActive ? styles.active : ''}`}
                      aria-current={isActive ? 'true' : undefined}
                      aria-label={`${folder.name}, ${folder.unread_count} não lidos`}
                      onClick={() =>
                        onFolderSelect(isActive ? undefined : folder.id)
                      }
                    >
                      <FolderIcon
                        className={`${styles.icon} ${styles.iconFolder}`}
                      />
                      <span className={styles.name}>{folder.name}</span>
                      <CountBadge count={folder.unread_count} />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      <footer className={styles.footer}>
        <button type="button" className={styles.addFeed} onClick={onAddFeed}>
          <PlusCircleIcon className={styles.addIcon} />
          Adicionar Feed
        </button>
        <button
          type="button"
          className={styles.gear}
          aria-label="Configurações"
        >
          <GearIcon />
        </button>
      </footer>
    </nav>
  );
}
