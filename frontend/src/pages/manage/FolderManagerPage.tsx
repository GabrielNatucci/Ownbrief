import { useState } from 'react';
import { errorMessage } from '../../api/client';
import { createFolder, deleteFolder, renameFolder } from '../../api/folders';
import type { Folder } from '../../api/types';
import { ConfirmDialog } from '../../components/manage/ConfirmDialog';
import { FolderPanel } from '../../components/manage/FolderPanel';
import { useFolders } from '../../hooks/useFolders';
import { useI18n } from '../../i18n';
import styles from './managePage.module.css';

export function FolderManagerPage() {
  const { t } = useI18n();
  const folders = useFolders();
  const [message, setMessage] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Folder | null>(null);
  const [busy, setBusy] = useState(false);

  const handleCreate = async (name: string) => {
    setMessage(null);
    try {
      await createFolder(name);
      folders.reload();
    } catch (cause) {
      setMessage(errorMessage(cause));
    }
  };

  const handleRename = async (folder: Folder, name: string) => {
    setMessage(null);
    try {
      await renameFolder(folder.id, name);
      folders.reload();
    } catch (cause) {
      setMessage(errorMessage(cause));
    }
  };

  const handleDelete = async () => {
    if (!pendingDelete) return;
    setBusy(true);
    try {
      await deleteFolder(pendingDelete.id);
      setMessage(
        `Pasta "${pendingDelete.name}" removida. Os feeds continuam sem pasta.`
      );
      setPendingDelete(null);
      folders.reload();
    } catch (cause) {
      setMessage(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-label={t('manage.foldersSection')}>
      {message && (
        <output className={styles.message} aria-live="polite">
          {message}
        </output>
      )}

      <FolderPanel
        folders={folders.data ?? []}
        busy={busy}
        error={folders.error}
        onCreate={(name) => void handleCreate(name)}
        onRename={(folder, name) => void handleRename(folder, name)}
        onDelete={(folder) => setPendingDelete(folder)}
      />

      {pendingDelete && (
        <ConfirmDialog
          title={t('folderPage.deleteTitle')}
          description={t('folderPage.deleteBody', { name: pendingDelete.name })}
          busy={busy}
          onConfirm={() => void handleDelete()}
          onCancel={() => setPendingDelete(null)}
        />
      )}
    </section>
  );
}
