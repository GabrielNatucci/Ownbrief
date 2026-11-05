import { useState } from 'react';
import { ApiError, errorMessage } from '../../api/client';
import { deleteFeed, syncFeed, updateFeed } from '../../api/feeds';
import type { Feed } from '../../api/types';
import { AddFeedForm } from '../../components/manage/AddFeedForm';
import { ConfirmDialog } from '../../components/manage/ConfirmDialog';
import { FeedTable } from '../../components/manage/FeedTable';
import { useFeeds } from '../../hooks/useFeeds';
import { useFolders } from '../../hooks/useFolders';
import { useI18n } from '../../i18n';
import styles from './managePage.module.css';

export function FeedManagerPage() {
  const { t } = useI18n();
  const feeds = useFeeds();
  const folders = useFolders();
  const [message, setMessage] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Feed | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = () => {
    feeds.reload();
    folders.reload();
  };

  const handleMove = async (feed: Feed, folderId: string | null) => {
    setMessage(null);
    try {
      await updateFeed(feed.id, { folder_id: folderId });
      refresh();
    } catch (cause) {
      setMessage(errorMessage(cause));
    }
  };

  const handleSync = async (feed: Feed) => {
    setMessage(null);
    try {
      const result = await syncFeed(feed.id);
      setMessage(
        result.failed
          ? `Falha ao sincronizar ${feed.title}: ${result.error ?? 'erro desconhecido'}`
          : `${feed.title}: ${result.new_articles} novos artigos.`
      );
      refresh();
    } catch (cause) {
      setMessage(errorMessage(cause));
    }
  };

  const handleDelete = async () => {
    if (!pendingDelete) return;
    setBusy(true);
    try {
      await deleteFeed(pendingDelete.id);
      setMessage(t('feedPage.deleted', { title: pendingDelete.title }));
      setPendingDelete(null);
      refresh();
    } catch (cause) {
      setMessage(
        cause instanceof ApiError ? cause.message : errorMessage(cause)
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-label={t('manage.feedsSection')}>
      <AddFeedForm folders={folders.data ?? []} onCreated={() => refresh()} />

      {message && (
        <output className={styles.message} aria-live="polite">
          {message}
        </output>
      )}

      <FeedTable
        feeds={feeds.data ?? []}
        folders={folders.data ?? []}
        loading={feeds.loading}
        error={feeds.error}
        onMove={(feed, folderId) => void handleMove(feed, folderId)}
        onSync={(feed) => void handleSync(feed)}
        onDelete={(feed) => setPendingDelete(feed)}
        onRetry={refresh}
      />

      {pendingDelete && (
        <ConfirmDialog
          title={t('feedPage.deleteTitle')}
          description={t('feedPage.deleteBody', { title: pendingDelete.title })}
          busy={busy}
          onConfirm={() => void handleDelete()}
          onCancel={() => setPendingDelete(null)}
        />
      )}
    </section>
  );
}
