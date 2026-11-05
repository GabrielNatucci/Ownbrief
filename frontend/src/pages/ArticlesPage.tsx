import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { setFavorite, setRead } from '../api/articles';
import { errorMessage } from '../api/client';
import { syncAllFeeds } from '../api/feeds';
import type { Article } from '../api/types';
import { ArticleList } from '../components/list/ArticleList';
import { AppShell } from '../components/shell/AppShell';
import { Header } from '../components/shell/Header';
import { Sidebar } from '../components/sidebar/Sidebar';
import { useArticles } from '../hooks/useArticles';
import { useFeeds } from '../hooks/useFeeds';
import { useFolders } from '../hooks/useFolders';
import { useStats } from '../hooks/useStats';
import { formatDateTime, plainText } from '../lib/format';
import {
  type ArticleViewState,
  filterLabel,
  parseViewState,
  startOfTodayUtc,
  toArticleFilters,
  toSearchString
} from '../lib/query';
import styles from './ArticlesPage.module.css';

const SEARCH_DEBOUNCE_MS = 300;

export function ArticlesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const view = parseViewState(searchParams.toString());

  const [query, setQuery] = useState(view.q);
  const [syncing, setSyncing] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const searchTimer = useRef<number | undefined>(undefined);
  const searchInputRef = useRef<HTMLInputElement>(null);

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

  const feedTitles = useMemo(() => {
    const map = new Map<string, string>();
    for (const feed of allFeeds.data ?? []) {
      map.set(feed.id, feed.title);
    }
    return map;
  }, [allFeeds.data]);

  const items = articles.data?.items ?? [];
  const selected = view.articleId
    ? (items.find((article) => article.id === view.articleId) ?? null)
    : null;

  const reloadCounters = useCallback(() => {
    stats.reload();
    feeds.reload();
    allFeeds.reload();
    folders.reload();
    today.reload();
  }, [stats, feeds, allFeeds, folders, today]);

  const patchArticle = useCallback(
    (articleId: string, patch: Partial<Article>) => {
      articles.mutate((current) =>
        current
          ? {
              ...current,
              items: current.items.map((article) =>
                article.id === articleId ? { ...article, ...patch } : article
              )
            }
          : current
      );
    },
    [articles]
  );

  const handleQueryChange = (value: string) => {
    setQuery(value);
    window.clearTimeout(searchTimer.current);
    searchTimer.current = window.setTimeout(() => {
      updateView({ q: value, articleId: undefined });
    }, SEARCH_DEBOUNCE_MS);
  };

  const handleSync = async () => {
    setSyncing(true);
    setMessage(null);
    try {
      await syncAllFeeds();
      articles.reload();
      reloadCounters();
    } catch (cause) {
      setMessage(errorMessage(cause));
    } finally {
      setSyncing(false);
    }
  };

  const toggleRead = useCallback(
    async (article: Article) => {
      const nextRead = !article.is_read;
      patchArticle(article.id, { is_read: nextRead });

      try {
        await setRead(article.id, nextRead);
        reloadCounters();
      } catch (cause) {
        patchArticle(article.id, { is_read: article.is_read });
        setMessage(errorMessage(cause));
      }
    },
    [patchArticle, reloadCounters]
  );

  const toggleFavorite = useCallback(
    async (article: Article) => {
      const nextFavorite = !article.is_favorite;
      patchArticle(article.id, { is_favorite: nextFavorite });

      try {
        await setFavorite(article.id, nextFavorite);
        reloadCounters();
      } catch (cause) {
        patchArticle(article.id, { is_favorite: article.is_favorite });
        setMessage(errorMessage(cause));
      }
    },
    [patchArticle, reloadCounters]
  );

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target?.isContentEditable === true;

      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        searchInputRef.current?.focus();
        return;
      }

      if (typing) {
        return;
      }

      if (event.key === 'Escape') {
        updateView({ articleId: undefined });
        return;
      }

      if (event.key === 'j' || event.key === 'k') {
        if (items.length === 0) return;
        const currentIndex = items.findIndex(
          (article) => article.id === view.articleId
        );
        const step = event.key === 'j' ? 1 : -1;
        const nextIndex =
          currentIndex === -1
            ? 0
            : Math.min(items.length - 1, Math.max(0, currentIndex + step));
        event.preventDefault();
        updateView({ articleId: items[nextIndex]?.id });
        return;
      }

      const article = items.find((item) => item.id === view.articleId);
      if (!article) return;

      if (event.key === 'm') {
        event.preventDefault();
        void toggleRead(article);
      }
      if (event.key === 's') {
        event.preventDefault();
        void toggleFavorite(article);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [items, view.articleId, updateView, toggleRead, toggleFavorite]);

  const sidebarError = feeds.error ?? folders.error ?? stats.error;
  const sidebarLoading = feeds.loading || folders.loading;

  const listTitle = view.feedId
    ? (feedTitles.get(view.feedId) ?? filterLabel(view.filter))
    : view.folderId
      ? (folders.data?.find((folder) => folder.id === view.folderId)?.name ??
        filterLabel(view.filter))
      : filterLabel(view.filter);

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
          searchInputRef={searchInputRef}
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
            updateView({ folderId, feedId: undefined, articleId: undefined })
          }
          onFeedSelect={(feedId) =>
            updateView({ feedId, folderId: undefined, articleId: undefined })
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
        <>
          {message && (
            <div className={styles.banner} role="alert">
              <span>{message}</span>
              <button type="button" onClick={() => setMessage(null)}>
                Fechar
              </button>
            </div>
          )}
          <ArticleList
            articles={items}
            feedTitles={feedTitles}
            total={articles.data?.total ?? 0}
            hasMore={articles.data?.has_more ?? false}
            loading={articles.loading}
            error={articles.error}
            selectedId={view.articleId}
            filterLabel={listTitle}
            onSelect={(articleId) => updateView({ articleId })}
            onToggleFavorite={(article) => void toggleFavorite(article)}
            onRetry={articles.reload}
          />
        </>
      }
      reader={
        selected ? (
          <article className={styles.reader}>
            <h1 className={styles.readerTitle}>{selected.title}</h1>
            <p className={styles.readerMeta}>
              {feedTitles.get(selected.feed_id) ?? 'Feed'}
              {selected.author ? ` · ${selected.author}` : ''} ·{' '}
              {formatDateTime(selected.published_at)}
            </p>
            <p className={styles.readerBody}>
              {plainText(selected.content || selected.description) ||
                'Este feed não publica resumo nem conteúdo.'}
            </p>
            <a
              className={styles.readerLink}
              href={selected.link}
              target="_blank"
              rel="noreferrer"
            >
              Abrir no site ↗
            </a>
          </article>
        ) : (
          <p className="placeholder">Selecione um artigo para ler</p>
        )
      }
    />
  );
}
