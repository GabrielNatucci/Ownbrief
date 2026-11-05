import { useEffect, useRef, useState } from 'react';
import { ApiError, errorMessage } from '../../api/client';
import { renameFolder } from '../../api/folders';
import type { Folder } from '../../api/types';
import { useI18n } from '../../i18n';
import styles from './RenameFolderDialog.module.css';

interface RenameFolderDialogProps {
  folder: Folder | null;
  onClose: () => void;
  onSaved: () => void;
}

export function RenameFolderDialog({
  folder,
  onClose,
  onSaved
}: RenameFolderDialogProps) {
  const { t } = useI18n();
  const [name, setName] = useState(folder?.name ?? '');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!folder) return;
    setName(folder.name);
    setError(null);
    inputRef.current?.focus();
    inputRef.current?.select();
  }, [folder]);

  if (!folder) {
    return null;
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const value = name.trim();
    if (!value) {
      setError(t('folderPage.createPlaceholder'));
      return;
    }

    setBusy(true);
    try {
      await renameFolder(folder.id, value);
      onSaved();
      onClose();
    } catch (cause) {
      setError(
        cause instanceof ApiError && cause.status === 409
          ? t('folderPage.duplicate')
          : errorMessage(cause)
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className={styles.overlay}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <dialog open className={styles.dialog} aria-labelledby="rename-title">
        <form onSubmit={submit}>
          <h2 id="rename-title" className={styles.title}>
            {t('folderPage.renameTitle')}
          </h2>

          <label className="visually-hidden" htmlFor="rename-folder-name">
            {t('folderPage.renameLabel', { name: folder.name })}
          </label>
          <input
            ref={inputRef}
            id="rename-folder-name"
            className={styles.input}
            value={name}
            onChange={(event) => setName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                event.preventDefault();
                onClose();
              }
            }}
          />

          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}

          <div className={styles.actions}>
            <button
              type="button"
              className={styles.button}
              onClick={onClose}
              disabled={busy}
            >
              {t('common.cancel')}
            </button>
            <button type="submit" className={styles.primary} disabled={busy}>
              {t('folderPage.save')}
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
