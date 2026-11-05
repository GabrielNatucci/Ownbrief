import { useEffect, useRef, useState } from 'react';
import { ApiError, errorMessage } from '../../api/client';
import { createFolder, renameFolder } from '../../api/folders';
import type { Folder } from '../../api/types';
import { useI18n } from '../../i18n';
import styles from './FolderDialog.module.css';

interface FolderDialogProps {
  open: boolean;
  folder?: Folder | null;
  onClose: () => void;
  onSaved: () => void;
}

export function FolderDialog({
  open,
  folder = null,
  onClose,
  onSaved
}: FolderDialogProps) {
  const { t } = useI18n();
  const editing = folder !== null;
  const [name, setName] = useState(folder?.name ?? '');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setName(folder?.name ?? '');
    setError(null);
    inputRef.current?.focus();
    if (editing) {
      inputRef.current?.select();
    }
  }, [open, folder, editing]);

  if (!open) {
    return null;
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const value = name.trim();

    if (!value) {
      setError(t('folderPage.emptyName'));
      return;
    }

    setBusy(true);
    try {
      if (folder) {
        await renameFolder(folder.id, value);
      } else {
        await createFolder(value);
      }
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
      <dialog open className={styles.dialog} aria-labelledby="folder-title">
        <form onSubmit={submit}>
          <h2 id="folder-title" className={styles.title}>
            {editing
              ? t('folderPage.renameTitle')
              : t('folderPage.createTitle')}
          </h2>

          <label className="visually-hidden" htmlFor="folder-name-input">
            {editing
              ? t('folderPage.renameLabel', { name: folder.name })
              : t('folderPage.createLabel')}
          </label>
          <input
            ref={inputRef}
            id="folder-name-input"
            className={styles.input}
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder={t('folderPage.createPlaceholder')}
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
              {editing ? t('folderPage.save') : t('folderPage.createAction')}
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
