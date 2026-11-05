import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { errorMessage } from '../api/client';
import { syncAllFeeds } from '../api/feeds';
import { AppShell } from '../components/shell/AppShell';
import { Header } from '../components/shell/Header';
import { Sidebar } from '../components/sidebar/Sidebar';
import { useArticles } from '../hooks/useArticles';
import { useFeeds } from '../hooks/useFeeds';
import { useFolders } from '../hooks/useFolders';
import { useStats } from '../hooks/useStats';
import {
  type ArticleViewState,
  parseViewState,
  startOfTodayUtc,
  toArticleFilters,
  toSearchString
} from '../lib/query';
import styles from './ArticlesPage.module.css';

const SKELETON_ROWS = [1, 2, 3, 4, 5];
const SEARCH_DEBOUNCE_MS = 300;

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export function ArticlesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const view = parseViewState(searchParams.toString());

  const [query, setQuery] = useState(view.q);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const searchTimer = useRef<number | undefined>(undefined);

  const articles = useArticles(toArticleFilters(view));
  const feeds = useFeeds(view.folderId);
  const allFeeds = useFeeds();
  const folders = useFolders();
  const stats = useStats();
  const today = useArticles({ publishedSince: startOfTodayUtc(), limit: 1 });

  const updateView = useCallback(
    (patch: Partial<ArticleViewState>) => {
      const next = { ...view, ...patch };
      setSearchParams(new URLSearchParams(toSearchString(next).slice(1)), {
        replace: true
      });
    },
    [view, setSearchParams]
  );

  useEffect(() => {
    setQuery(view.q);
  }, [view.q]);

  const handleQueryChange = (value: string) => {
    setQuery(value);
    window.clearTimeout(searchTimer.current);
    searchTimer.current = window.setTimeout(() => {
      updateView({ q: value, articleId: undefined });
    }, SEARCH_DEBOUNCE_MS);
  };

  const handleSync = async () => {
    setSyncing(true);
    setSyncError(null);
    try {
      await syncAllFeeds();
      articles.reload();
      feeds.reload();
      allFeeds.reload();
      folders.reload();
      stats.reload();
      today.reload();
    } catch (cause) {
      setSyncError(errorMessage(cause));
    } finally {
      setSyncing(false);
    }
  };

  const sidebarError = feeds.error ?? folders.error ?? stats.error;
  const sidebarLoading = feeds.loading || folders.loading;

  return (
    <AppShell
      header={
        <Header
          filter={view.filter}
          onFilterChange={(filter) =>
            updateView({ filter, articleId: undefined })
          }
          query={query}
          onQueryChange={handleQueryChange}
          onSync={handleSync}
          syncing={syncing}
          lastSyncedAt={stats.data?.last_synced_at ?? null}
        />
      }
      sidebar={
        <Sidebar
          stats={stats.data}
          folders={folders.data ?? []}
          feeds={feeds.data ?? []}
          todayCount={today.data?.total ?? 0}
          activeFilter={view.filter}
          activeFolderId={view.folderId}
          activeFeedId={view.feedId}
          loading={sidebarLoading}
          error={sidebarError}
          onFilterChange={(filter) =>
            updateView({ filter, articleId: undefined })
          }
          onFolderSelect={(folderId) =>
            updateView({
              folderId,
              feedId: undefined,
              articleId: undefined
            })
          }
          onFeedSelect={(feedId) =>
            updateView({
              feedId,
              folderId: undefined,
              articleId: undefined
            })
          }
          onAddFeed={() => updateView({})}
          onRetry={() => {
            feeds.reload();
            folders.reload();
            stats.reload();
          }}
        />
      }
      list={
        <div className={styles.page}>
          <div className={styles.status}>
            <span>
              {articles.data
                ? `${articles.data.total} artigos · ${articles.data.items.length} nesta página`
                : 'Carregando…'}
            </span>
            <span>{articles.data?.has_more ? 'há mais' : ''}</span>
          </div>

          {syncError && (
            <div className={styles.error} role="alert">
              <p>{syncError}</p>
            </div>
          )}

          {articles.loading && (
            <div aria-busy="true" aria-label="Carregando artigos">
              {SKELETON_ROWS.map((row) => (
                <div key={row} className={styles.skeleton} />
              ))}
            </div>
          )}

          {!articles.loading && articles.error && (
            <div className={styles.error} role="alert">
              <p>{articles.error}</p>
              <button
                type="button"
                className={styles.retry}
                onClick={articles.reload}
              >
                Tentar novamente
              </button>
            </div>
          )}

          {!articles.loading &&
            !articles.error &&
            articles.data &&
            articles.data.items.length === 0 && (
              <p className={styles.empty}>Nenhum artigo encontrado.</p>
            )}

          {!articles.loading &&
            !articles.error &&
            articles.data &&
            articles.data.items.length > 0 && (
              <ul className={styles.list}>
                {articles.data.items.map((article) => (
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
