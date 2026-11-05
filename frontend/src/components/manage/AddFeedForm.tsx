import { useState } from 'react';
import { ApiError, errorMessage } from '../../api/client';
import { createFeed } from '../../api/feeds';
import type { Feed, Folder } from '../../api/types';
import { useI18n } from '../../i18n';
import styles from './AddFeedForm.module.css';

interface AddFeedFormProps {
  folders: Folder[];
  onCreated: (feed: Feed) => void;
}

export function AddFeedForm({ folders, onCreated }: AddFeedFormProps) {
  const { t } = useI18n();
  const [url, setUrl] = useState('');
  const [folderId, setFolderId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    if (!url.trim()) {
      setError(t('addFeed.emptyUrl'));
      return;
    }

    setBusy(true);
    try {
      const feed = await createFeed({
        url: url.trim(),
        folder_id: folderId || null
      });
      setSuccess(t('addFeed.success', { title: feed.title }));
      setUrl('');
      onCreated(feed);
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 409) {
        setError(t('addFeed.duplicate'));
      } else if (cause instanceof ApiError && cause.status === 400) {
        setError(cause.message);
      } else if (cause instanceof ApiError && cause.status === 422) {
        setError(t('addFeed.invalidUrl'));
      } else {
        setError(errorMessage(cause));
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className={styles.form} onSubmit={submit}>
      <div className={styles.field}>
        <label className={styles.label} htmlFor="feed-url">
          {t('addFeed.urlLabel')}
        </label>
        <input
          id="feed-url"
          className={styles.input}
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          placeholder="https://exemplo.com/rss.xml"
          autoComplete="off"
        />
      </div>

      <div className={styles.field}>
        <label className={styles.label} htmlFor="feed-folder">
          {t('addFeed.folderLabel')}
        </label>
        <select
          id="feed-folder"
          className={styles.select}
          value={folderId}
          onChange={(event) => setFolderId(event.target.value)}
        >
          <option value="">{t('addFeed.noFolder')}</option>
          {folders.map((folder) => (
            <option key={folder.id} value={folder.id}>
              {folder.name}
            </option>
          ))}
        </select>
      </div>

      <button type="submit" className={styles.submit} disabled={busy}>
        {busy ? t('addFeed.busy') : t('addFeed.submit')}
      </button>

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      {success && (
        <output className={styles.success} aria-live="polite">
          {success}
        </output>
      )}
    </form>
  );
}
