import { useState } from 'react';
import type { Folder } from '../../api/types';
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
    <section className={styles.panel} aria-label="Pastas">
      <form className={styles.createForm} onSubmit={submitCreate}>
        <label className="visually-hidden" htmlFor="folder-name">
          Nome da nova pasta
        </label>
        <input
          id="folder-name"
          className={styles.input}
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Nome da pasta"
        />
        <button type="submit" className={styles.submit} disabled={busy}>
          Criar pasta
        </button>
      </form>

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}

      {folders.length === 0 ? (
        <p className={styles.empty}>Nenhuma pasta criada.</p>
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
                    Novo nome para {folder.name}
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
                    Salvar
                  </button>
                  <button
                    type="button"
                    className={styles.action}
                    onClick={() => setEditingId(null)}
                  >
                    Cancelar
                  </button>
                </>
              ) : (
                <>
                  <span className={styles.name}>{folder.name}</span>
                  <span className={styles.count}>
                    {folder.feeds_count} feeds · {folder.unread_count} não lidos
                  </span>
                  <button
                    type="button"
                    className={styles.action}
                    onClick={() => {
                      setEditingId(folder.id);
                      setEditingName(folder.name);
                    }}
                  >
                    Renomear
                  </button>
                  <button
                    type="button"
                    className={`${styles.action} ${styles.delete}`}
                    onClick={() => onDelete(folder)}
                  >
                    Excluir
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
