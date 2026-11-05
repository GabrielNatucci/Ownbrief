import type { Feed, FeedWithCounts, Folder } from '../../api/types';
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
  if (loading) {
    return <p className={styles.message}>Carregando feeds…</p>;
  }

  if (error) {
    return (
      <div className={styles.message} role="alert">
        <p>{error}</p>
        <button type="button" className={styles.action} onClick={onRetry}>
          Tentar novamente
        </button>
      </div>
    );
  }

  if (feeds.length === 0) {
    return (
      <p className={styles.empty}>
        Nenhum feed cadastrado. Use o formulário acima para adicionar o
        primeiro.
      </p>
    );
  }

  return (
    <table className={styles.table}>
      <caption className="visually-hidden">
        Feeds cadastrados, com pasta, não lidos e ações
      </caption>
      <thead>
        <tr>
          <th scope="col">Feed</th>
          <th scope="col">Pasta</th>
          <th scope="col">Não lidos</th>
          <th scope="col">Estado</th>
          <th scope="col">Ações</th>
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
                aria-label={`Pasta de ${feed.title}`}
                value={feed.folder_id ?? ''}
                onChange={(event) => onMove(feed, event.target.value || null)}
              >
                <option value="">Sem pasta</option>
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
                  falha no último sync
                </span>
              ) : feed.last_synced_at ? (
                <span className={styles.ok}>
                  {new Date(feed.last_synced_at).toLocaleString('pt-BR')}
                </span>
              ) : (
                <span className={styles.ok}>nunca sincronizado</span>
              )}
            </td>
            <td>
              <div className={styles.actions}>
                <button
                  type="button"
                  className={styles.action}
                  onClick={() => onSync(feed)}
                >
                  Sincronizar
                </button>
                <button
                  type="button"
                  className={`${styles.action} ${styles.delete}`}
                  onClick={() => onDelete(feed)}
                >
                  Excluir
                </button>
              </div>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
