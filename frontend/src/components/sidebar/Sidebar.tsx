import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useI18n } from '../../i18n';
import { feedMonogram } from '../../lib/monogram';
import { FILTERS } from '../../lib/query';
import { CountBadge } from '../ui/CountBadge';
import { Monogram } from '../ui/Monogram';
import {
  AllArticlesIcon,
  CalendarIcon,
  FolderIcon,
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
  onRenameFolder,
  onDeleteFolder,
  onMoveFeed,
  onCreateFolder,
  onRetry
}: SidebarProps) {
  const { t } = useI18n();
  const [draggingFeed, setDraggingFeed] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const noFeedOrFolder =
    activeFeedId === undefined && activeFolderId === undefined;

  const counts: Record<string, number> = {
    unread: stats?.unread ?? 0,
    all: stats?.articles ?? 0,
    favorites: stats?.favorites ?? 0,
    today: todayCount
  };

  return (
    <nav className={styles.sidebar} aria-label={t('sidebar.filters')}>
      <div className={styles.scroll}>
        <section className={styles.group} aria-label={t('sidebar.filters')}>
          <h2 className={styles.groupTitle}>{t('sidebar.filters')}</h2>
          <ul className={styles.list}>
            {FILTERS.map((value) => {
              const Icon = FILTER_ICONS[value];
              const isActive = noFeedOrFolder && activeFilter === value;
              const count = counts[value] ?? 0;
              const label =
                value === 'all'
                  ? t('filters.allSidebar')
                  : t(`filters.${value}`);

              return (
                <li key={value}>
                  <button
                    type="button"
                    className={`${styles.item} ${isActive ? styles.active : ''}`}
                    aria-current={isActive ? 'true' : undefined}
                    aria-label={t('filters.countAria', { label, count })}
                    onClick={() => onFilterChange(value)}
                  >
                    <Icon
                      className={`${styles.icon} ${FILTER_ICON_CLASS[value]}`}
                    />
                    <span className={styles.name}>{label}</span>
                    <CountBadge
                      count={count}
                      accent={value === 'unread' && isActive}
                    />
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <section className={styles.group} aria-label={t('sidebar.feeds')}>
          <div className={styles.groupHeader}>
            <h2 className={styles.groupTitle}>{t('sidebar.feeds')}</h2>
            <span className={styles.groupMeta}>
              {t('sidebar.activeFeeds', { count: feeds.length })}
            </span>
          </div>

          {loading && (
            <div aria-busy="true" aria-label={t('sidebar.loadingFeeds')}>
              {SKELETON_ROWS.map((row) => (
                <div key={row} className={styles.skeletonRow} />
              ))}
            </div>
          )}

          {!loading && error && (
            <div className={styles.errorBox} role="alert">
              <p>{error}</p>
              <button type="button" className={styles.retry} onClick={onRetry}>
                {t('common.retry')}
              </button>
            </div>
          )}

          {!loading && !error && feeds.length === 0 && (
            <p className={styles.empty}>{t('sidebar.noFeeds')}</p>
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
                      draggable
                      title={t('sidebar.dragHint')}
                      className={`${styles.item} ${isActive ? styles.active : ''} ${
                        draggingFeed === feed.id ? styles.dragging : ''
                      }`}
                      aria-current={isActive ? 'true' : undefined}
                      aria-label={t('sidebar.feedAria', {
                        title: feed.title,
                        count: feed.unread_count
                      })}
                      onClick={() =>
                        onFeedSelect(isActive ? undefined : feed.id)
                      }
                      onDragStart={(event) => {
                        event.dataTransfer.setData('text/plain', feed.id);
                        event.dataTransfer.effectAllowed = 'move';
                        setDraggingFeed(feed.id);
                      }}
                      onDragEnd={() => {
                        setDraggingFeed(null);
                        setDropTarget(null);
                      }}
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

        <section className={styles.group} aria-label={t('sidebar.folders')}>
          <div className={`${styles.groupHeader} ${styles.groupHeaderLead}`}>
            <button
              type="button"
              className={styles.addFolder}
              aria-label={t('folderPage.createTitle')}
              title={t('folderPage.createTitle')}
              onClick={onCreateFolder}
            >
              <Plus size={12} strokeWidth={2.5} />
            </button>
            <h2 className={styles.groupTitle}>{t('sidebar.folders')}</h2>
          </div>

          {folders.length === 0 && !loading && (
            <p className={styles.empty}>{t('sidebar.noFolders')}</p>
          )}

          {folders.length > 0 && (
            <ul className={styles.list}>
              {folders.map((folder) => {
                const isActive = activeFolderId === folder.id;

                return (
                  <li
                    key={folder.id}
                    className={`${styles.folderRow} ${
                      dropTarget === folder.id ? styles.dropTarget : ''
                    }`}
                    onDragOver={(event) => {
                      if (!draggingFeed) return;
                      event.preventDefault();
                      event.dataTransfer.dropEffect = 'move';
                      setDropTarget(folder.id);
                    }}
                    onDragLeave={() => {
                      setDropTarget((current) =>
                        current === folder.id ? null : current
                      );
                    }}
                    onDrop={(event) => {
                      event.preventDefault();
                      const feedId = event.dataTransfer.getData('text/plain');
                      setDropTarget(null);
                      setDraggingFeed(null);
                      if (feedId) {
                        onMoveFeed(feedId, folder.id);
                      }
                    }}
                  >
                    <button
                      type="button"
                      className={`${styles.folderLink} ${isActive ? styles.activeRow : ''}`}
                      aria-current={isActive ? 'true' : undefined}
                      aria-label={t('sidebar.folderAria', {
                        name: folder.name,
                        count: folder.unread_count
                      })}
                      onClick={() =>
                        onFolderSelect(isActive ? undefined : folder.id)
                      }
                    >
                      <FolderIcon
                        className={`${styles.icon} ${styles.iconFolder}`}
                      />
                      <span className={styles.name}>{folder.name}</span>
                    </button>

                    <span className={styles.folderCount}>
                      {folder.unread_count}
                    </span>

                    <button
                      type="button"
                      className={styles.rowAction}
                      aria-label={`${t('folderPage.rename')}: ${folder.name}`}
                      onClick={() => onRenameFolder(folder)}
                    >
                      <Pencil size={11} />
                    </button>
                    <button
                      type="button"
                      className={styles.rowAction}
                      aria-label={`${t('folderPage.deleteFolder')}: ${folder.name}`}
                      onClick={() => onDeleteFolder(folder)}
                    >
                      <Trash2 size={11} />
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
          {t('sidebar.addFeed')}
        </button>
      </footer>
    </nav>
  );
}
