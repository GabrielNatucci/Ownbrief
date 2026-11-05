import { Check, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { ApiError, errorMessage } from '../../api/client';
import { createFeed } from '../../api/feeds';
import type { Feed, Folder } from '../../api/types';
import { useI18n } from '../../i18n';
import styles from './AddFeedModal.module.css';

interface AddFeedModalProps {
  open: boolean;
  folders: Folder[];
  onClose: () => void;
  onCreated: (feed: Feed) => void;
}

const URL_PATTERN = /^https?:\/\/\S+$/i;

export function AddFeedModal({
  open,
  folders,
  onClose,
  onCreated
}: AddFeedModalProps) {
  const { t } = useI18n();
  const [url, setUrl] = useState('');
  const [name, setName] = useState('');
  const [folderId, setFolderId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const urlRef = useRef<HTMLInputElement>(null);

  const looksValid = URL_PATTERN.test(url.trim());

  useEffect(() => {
    if (!open) {
      return;
    }

    const previous = document.activeElement as HTMLElement | null;
    urlRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      previous?.focus?.();
    };
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  const close = () => {
    if (busy) return;
    setUrl('');
    setName('');
    setFolderId('');
    setError(null);
    onClose();
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!url.trim()) {
      setError(t('addFeed.emptyUrl'));
      return;
    }
    if (!looksValid) {
      setError(t('addFeed.invalidUrl'));
      return;
    }

    setBusy(true);
    try {
      const feed = await createFeed({
        url: url.trim(),
        title: name.trim() || null,
        folder_id: folderId || null
      });
      onCreated(feed);
      setUrl('');
      setName('');
      setFolderId('');
      onClose();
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
    <div
      className={styles.overlay}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          close();
        }
      }}
    >
      <dialog
        open
        className={styles.dialog}
        aria-labelledby="add-feed-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <form onSubmit={submit}>
          <header className={styles.header}>
            <h2 id="add-feed-title" className={styles.title}>
              {t('addFeed.title')}
            </h2>
            <button
              type="button"
              className={styles.close}
              aria-label={t('common.close')}
              onClick={close}
            >
              <X size={14} />
            </button>
          </header>

          <div className={styles.body}>
            <div className={styles.field}>
              <div className={styles.labelRow}>
                <label className={styles.label} htmlFor="add-feed-url">
                  {t('addFeed.urlLabel')}
                </label>
                {looksValid && (
                  <span className={styles.valid}>
                    <Check size={11} />
                    {t('addFeed.urlValid')}
                  </span>
                )}
              </div>
              <input
                ref={urlRef}
                id="add-feed-url"
                className={styles.input}
                value={url}
                onChange={(event) => setUrl(event.target.value)}
                placeholder="https://news.ycombinator.com/rss"
                autoComplete="off"
                spellCheck={false}
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="add-feed-name">
                {t('addFeed.nameLabel')}
              </label>
              <input
                id="add-feed-name"
                className={styles.input}
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder={t('addFeed.nameOptional')}
                autoComplete="off"
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="add-feed-folder">
                {t('addFeed.folderLabel')}
              </label>
              <select
                id="add-feed-folder"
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

            {error && (
              <p className={styles.error} role="alert">
                {error}
              </p>
            )}
          </div>

          <footer className={styles.footer}>
            <button
              type="button"
              className={styles.cancel}
              onClick={close}
              disabled={busy}
            >
              {t('common.cancel')}
            </button>
            <button type="submit" className={styles.submit} disabled={busy}>
              {busy ? t('addFeed.busy') : t('addFeed.submit')}
            </button>
          </footer>
        </form>
      </dialog>
    </div>
  );
}
