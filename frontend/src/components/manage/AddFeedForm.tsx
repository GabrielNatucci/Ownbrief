import { useState } from 'react';
import { ApiError, errorMessage } from '../../api/client';
import { createFeed } from '../../api/feeds';
import type { Feed, Folder } from '../../api/types';
import styles from './AddFeedForm.module.css';

interface AddFeedFormProps {
  folders: Folder[];
  onCreated: (feed: Feed) => void;
}

export function AddFeedForm({ folders, onCreated }: AddFeedFormProps) {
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
      setError('Informe a URL do feed.');
      return;
    }

    setBusy(true);
    try {
      const feed = await createFeed({
        url: url.trim(),
        folder_id: folderId || null
      });
      setSuccess(`"${feed.title}" adicionado.`);
      setUrl('');
      onCreated(feed);
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 409) {
        setError('Este feed já está cadastrado.');
      } else if (cause instanceof ApiError && cause.status === 400) {
        setError(cause.message);
      } else if (cause instanceof ApiError && cause.status === 422) {
        setError('URL inválida: use http:// ou https://.');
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
          URL do feed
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
          Pasta
        </label>
        <select
          id="feed-folder"
          className={styles.select}
          value={folderId}
          onChange={(event) => setFolderId(event.target.value)}
        >
          <option value="">Sem pasta</option>
          {folders.map((folder) => (
            <option key={folder.id} value={folder.id}>
              {folder.name}
            </option>
          ))}
        </select>
      </div>

      <button type="submit" className={styles.submit} disabled={busy}>
        {busy ? 'Buscando feed…' : 'Adicionar'}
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
