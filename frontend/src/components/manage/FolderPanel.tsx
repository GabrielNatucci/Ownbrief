import { useState } from 'react';
import type { Folder } from '../../api/types';
import { useI18n } from '../../i18n';
import styles from './FolderPanel.module.css';

interface FolderPanelProps {
  folders: Folder[];
  busy: boolean;
  error: string | null;
  onCreate: (name: string) => void;
  onRename: (folder: Folder, name: string) => void;
  onDelete: (folder: Folder) => void;
}

export function FolderPanel({
  folders,
  busy,
  error,
  onCreate,
  onRename,
  onDelete
}: FolderPanelProps) {
  const { t } = useI18n();
  const [name, setName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');

  const submitCreate = (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    onCreate(name.trim());
    setName('');
  };

  const submitRename = (folder: Folder) => {
    if (!editingName.trim()) return;
    onRename(folder, editingName.trim());
    setEditingId(null);
  };

  return (
    <section className={styles.panel} aria-label={t('sidebar.folders')}>
      <form className={styles.createForm} onSubmit={submitCreate}>
        <label className="visually-hidden" htmlFor="folder-name">
          {t('folderPage.createLabel')}
        </label>
        <input
          id="folder-name"
          className={styles.input}
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder={t('folderPage.createPlaceholder')}
        />
        <button type="submit" className={styles.submit} disabled={busy}>
          {t('folderPage.create')}
        </button>
      </form>

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}

      {folders.length === 0 ? (
        <p className={styles.empty}>{t('folderPage.empty')}</p>
      ) : (
        <ul className={styles.list}>
          {folders.map((folder) => (
            <li key={folder.id} className={styles.item}>
              {editingId === folder.id ? (
                <>
                  <label
                    className="visually-hidden"
                    htmlFor={`rename-${folder.id}`}
                  >
                    {t('folderPage.renameLabel', { name: folder.name })}
                  </label>
                  <input
                    id={`rename-${folder.id}`}
                    className={styles.input}
                    value={editingName}
                    onChange={(event) => setEditingName(event.target.value)}
                  />
                  <button
                    type="button"
                    className={styles.action}
                    onClick={() => submitRename(folder)}
                  >
                    {t('folderPage.save')}
                  </button>
                  <button
                    type="button"
                    className={styles.action}
                    onClick={() => setEditingId(null)}
                  >
                    {t('common.cancel')}
                  </button>
                </>
              ) : (
                <>
                  <span className={styles.name}>{folder.name}</span>
                  <span className={styles.count}>
                    {t('folderPage.counts', {
                      feeds: folder.feeds_count,
                      unread: folder.unread_count
                    })}
                  </span>
                  <button
                    type="button"
                    className={styles.action}
                    onClick={() => {
                      setEditingId(folder.id);
                      setEditingName(folder.name);
                    }}
                  >
                    {t('folderPage.rename')}
                  </button>
                  <button
                    type="button"
                    className={`${styles.action} ${styles.delete}`}
                    onClick={() => onDelete(folder)}
                  >
                    {t('common.delete')}
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
