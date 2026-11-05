import { AppShell } from '../components/shell/AppShell';
import { useArticles } from '../hooks/useArticles';
import styles from './ArticlesPage.module.css';

const SKELETON_ROWS = [1, 2, 3, 4, 5];

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export function ArticlesPage() {
  const { data, loading, error, reload } = useArticles({ limit: 50 });

  return (
    <AppShell
      sidebar={<p className="placeholder">Filtros, feeds e pastas</p>}
      list={
        <div className={styles.page}>
          <div className={styles.status}>
            <span>
              {data
                ? `${data.total} artigos · ${data.items.length} nesta página`
                : 'Carregando…'}
            </span>
            <span>{data?.has_more ? 'há mais' : ''}</span>
          </div>

          {loading && (
            <div aria-busy="true" aria-label="Carregando artigos">
              {SKELETON_ROWS.map((row) => (
                <div key={row} className={styles.skeleton} />
              ))}
            </div>
          )}

          {!loading && error && (
            <div className={styles.error} role="alert">
              <p>{error}</p>
              <button type="button" className={styles.retry} onClick={reload}>
                Tentar novamente
              </button>
            </div>
          )}

          {!loading && !error && data && data.items.length === 0 && (
            <p className={styles.empty}>Nenhum artigo encontrado.</p>
          )}

          {!loading && !error && data && data.items.length > 0 && (
            <ul className={styles.list}>
              {data.items.map((article) => (
                <li key={article.id} className={styles.item}>
                  <span className={styles.title}>{article.title}</span>
                  <span className={styles.meta}>
                    {formatDate(article.published_at)}
                    {article.author ? ` · ${article.author}` : ''}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      }
      reader={<p className="placeholder">Selecione um artigo para ler</p>}
    />
  );
}
