import type { Feed, FeedWithCounts, Folder } from '../../api/types';
import { useI18n } from '../../i18n';
import styles from './FeedTable.module.css';

interface FeedTableProps {
  feeds: FeedWithCounts[];
  folders: Folder[];
  loading: boolean;
  error: string | null;
  onMove: (feed: Feed, folderId: string | null) => void;
  onSync: (feed: Feed) => void;
  onDelete: (feed: Feed) => void;
  onRetry: () => void;
}

export function FeedTable({
  feeds,
  folders,
  loading,
  error,
  onMove,
  onSync,
  onDelete,
  onRetry
}: FeedTableProps) {
  const { t, formatDateTime } = useI18n();

  if (loading) {
    return <p className={styles.message}>{t('feedTable.loading')}</p>;
  }

  if (error) {
    return (
      <div className={styles.message} role="alert">
        <p>{error}</p>
        <button type="button" className={styles.action} onClick={onRetry}>
          {t('common.retry')}
        </button>
      </div>
    );
  }

  if (feeds.length === 0) {
    return <p className={styles.empty}>{t('feedTable.empty')}</p>;
  }

  return (
    <table className={styles.table}>
      <caption className="visually-hidden">{t('feedTable.caption')}</caption>
      <thead>
        <tr>
          <th scope="col">{t('feedTable.feed')}</th>
          <th scope="col">{t('feedTable.folder')}</th>
          <th scope="col">{t('feedTable.unread')}</th>
          <th scope="col">{t('feedTable.status')}</th>
          <th scope="col">{t('feedTable.actions')}</th>
        </tr>
      </thead>
      <tbody>
        {feeds.map((feed) => (
          <tr key={feed.id}>
            <td>
              <span className={styles.title}>{feed.title}</span>
              <span className={styles.url}>{feed.url}</span>
            </td>
            <td>
              <select
                className={styles.select}
                aria-label={t('feedTable.folderOf', { title: feed.title })}
                value={feed.folder_id ?? ''}
                onChange={(event) => onMove(feed, event.target.value || null)}
              >
                <option value="">{t('addFeed.noFolder')}</option>
                {folders.map((folder) => (
                  <option key={folder.id} value={folder.id}>
                    {folder.name}
                  </option>
                ))}
              </select>
            </td>
            <td>{feed.unread_count}</td>
            <td>
              {feed.last_error ? (
                <span className={styles.error} title={feed.last_error}>
                  {t('feedTable.syncFailed')}
                </span>
              ) : feed.last_synced_at ? (
                <span className={styles.ok}>
                  {formatDateTime(feed.last_synced_at)}
                </span>
              ) : (
                <span className={styles.ok}>{t('feedTable.neverSynced')}</span>
              )}
            </td>
            <td>
              <div className={styles.actions}>
                <button
                  type="button"
                  className={styles.action}
                  onClick={() => onSync(feed)}
                >
                  {t('feedTable.sync')}
                </button>
                <button
                  type="button"
                  className={`${styles.action} ${styles.delete}`}
                  onClick={() => onDelete(feed)}
                >
                  {t('feedTable.delete')}
                </button>
              </div>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
