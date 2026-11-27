import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { markAllRead, setFavorite, setRead } from '../api/articles';
import { errorMessage } from '../api/client';
import { deleteFeed, syncAllFeeds, updateFeed } from '../api/feeds';
import { createFolder, deleteFolder, renameFolder } from '../api/folders';
import type { Article, FeedWithCounts, Folder } from '../api/types';
import { AddFeedModal } from '../components/feeds/AddFeedModal';
import { ArticleList } from '../components/list/ArticleList';
import { Reader } from '../components/reader/Reader';
import { AppShell } from '../components/shell/AppShell';
import { Header } from '../components/shell/Header';
import { Sidebar } from '../components/sidebar/Sidebar';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { useArticle } from '../hooks/useArticle';
import { useArticles } from '../hooks/useArticles';
import { useFeeds } from '../hooks/useFeeds';
import { useFolders } from '../hooks/useFolders';
import { useHealth } from '../hooks/useHealth';
import { useStats } from '../hooks/useStats';
import { useTextScale } from '../hooks/useTextScale';
import { useI18n } from '../i18n';
import {
  type ArticleViewState,
  parseViewState,
  startOfTodayUtc,
  toArticleFilters,
  toSearchString
} from '../lib/query';
import styles from './ArticlesPage.module.css';

const SEARCH_DEBOUNCE_MS = 300;

export function ArticlesPage() {
  const { t, plural } = useI18n();
  const [searchParams, setSearchParams] = useSearchParams();
  const view = parseViewState(searchParams.toString());

  const [query, setQuery] = useState(view.q);
  const [syncing, setSyncing] = useState(false);
  const [markAllBusy, setMarkAllBusy] = useState(false);
  const [addFeedOpen, setAddFeedOpen] = useState(false);
  const [deletingFolder, setDeletingFolder] = useState<Folder | null>(null);
  const [folderBusy, setFolderBusy] = useState(false);
  const [deletingFeed, setDeletingFeed] = useState<FeedWithCounts | null>(null);
  const [feedBusy, setFeedBusy] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(() => {
    const isDesktop = window.matchMedia('(min-width: 1180px)').matches;
    if (!isDesktop) {
      return false;
    }
    const stored = window.localStorage.getItem('sidebar.open');
    return stored === null ? true : stored === 'true';
  });
  const [message, setMessage] = useState<string | null>(null);
  const searchTimer = useRef<number | undefined>(undefined);
  // Selection mirror updated synchronously, so rapid key presses never read a stale url.
  const selectionRef = useRef<string | undefined>(view.articleId);
  const itemsRef = useRef<Article[]>([]);
  selectionRef.current = view.articleId;
  const searchInputRef = useRef<HTMLInputElement>(null);

  const articles = useArticles(toArticleFilters(view));
  const feeds = useFeeds(view.folderId);
  const allFeeds = useFeeds();
  const folders = useFolders();
  const stats = useStats();
  const today = useArticles({ publishedSince: startOfTodayUtc(), limit: 1 });
  const health = useHealth();
  const { scale, cycle: cycleScale } = useTextScale();

  const updateView = useCallback(
    (patch: Partial<ArticleViewState>) => {
      const next = { ...view, ...patch };
      setSearchParams(new URLSearchParams(toSearchString(next).slice(1)), {
        replace: true
      });
      selectionRef.current = next.articleId;

      const isNarrow = window.matchMedia('(max-width: 1179px)').matches;
      if (isNarrow && (patch.filter || patch.feedId || patch.folderId)) {
        setSidebarOpen(false);
      }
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
  itemsRef.current = items;
  const inList = view.articleId
    ? (items.find((article) => article.id === view.articleId) ?? null)
    : null;
  const missingId = view.articleId && !inList ? view.articleId : undefined;
  const fetched = useArticle(missingId);
  const selected = inList ?? fetched.data;
  const selectedFeed = allFeeds.data?.find(
    (feed) => feed.id === selected?.feed_id
  );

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

  const markAllDisabled = view.filter === 'favorites' || view.q.length > 0;
  const markAllHint =
    view.filter === 'favorites'
      ? t('header.markAllOffFavorites')
      : view.q
        ? t('header.markAllOffSearch')
        : t('header.markAllHint');

  const handleMarkAllRead = async () => {
    setMarkAllBusy(true);
    setMessage(null);
    try {
      const scope = view.feedId
        ? { feed_id: view.feedId }
        : view.folderId
          ? { folder_id: view.folderId }
          : { article_ids: items.map((article) => article.id) };
      const result = await markAllRead(scope);
      articles.reload();
      reloadCounters();
      setMessage(plural('list.markAllDone', result.updated));
    } catch (cause) {
      setMessage(errorMessage(cause));
    } finally {
      setMarkAllBusy(false);
    }
  };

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

      const currentItems = itemsRef.current;

      if (event.key === 'j' || event.key === 'k') {
        if (currentItems.length === 0) return;
        const currentIndex = currentItems.findIndex(
          (article) => article.id === selectionRef.current
        );
        const step = event.key === 'j' ? 1 : -1;
        const nextIndex =
          currentIndex === -1
            ? 0
            : Math.min(
                currentItems.length - 1,
                Math.max(0, currentIndex + step)
              );
        event.preventDefault();
        updateView({ articleId: currentItems[nextIndex]?.id });
        return;
      }

      const article = currentItems.find(
        (item) => item.id === selectionRef.current
      );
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
  }, [updateView, toggleRead, toggleFavorite]);

  const sidebarError = feeds.error ?? folders.error ?? stats.error;
  const sidebarLoading = feeds.loading || folders.loading;

  const filterTitle =
    view.filter === 'all'
      ? t('filters.allSidebar')
      : t(`filters.${view.filter}`);
  const listTitle = view.feedId
    ? (feedTitles.get(view.feedId) ?? filterTitle)
    : view.folderId
      ? (folders.data?.find((folder) => folder.id === view.folderId)?.name ??
        filterTitle)
      : filterTitle;

  return (
    <>
      <AppShell
        sidebarOpen={sidebarOpen}
        view={selected ? 'reader' : 'list'}
        onCloseSidebar={() => setSidebarOpen(false)}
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
            online={health.online}
            markAllBusy={markAllBusy}
            markAllDisabled={markAllDisabled}
            markAllHint={markAllHint}
            onMarkAllRead={() => void handleMarkAllRead()}
            sidebarOpen={sidebarOpen}
            onToggleSidebar={() => {
              setSidebarOpen((current) => {
                const next = !current;
                if (window.matchMedia('(min-width: 1180px)').matches) {
                  window.localStorage.setItem('sidebar.open', String(next));
                }
                return next;
              });
            }}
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
            onAddFeed={() => setAddFeedOpen(true)}
            onRenameFolder={async (folder, name) => {
              const renamed = await renameFolder(folder.id, name);
              folders.mutate((current) =>
                current
                  ? current
                      .map((item) =>
                        item.id === renamed.id ? { ...item, ...renamed } : item
                      )
                      // The API lists folders by name.
                      .sort((a, b) => a.name.localeCompare(b.name))
                  : current
              );
            }}
            onCreateFolder={async (name) => {
              const created = await createFolder(name);
              // The write endpoints return no counters; a new folder is empty.
              const folder: Folder = {
                ...created,
                feeds_count: 0,
                unread_count: 0
              };
              folders.mutate((current) =>
                [...(current ?? []), folder].sort((a, b) =>
                  a.name.localeCompare(b.name)
                )
              );
            }}
            onDeleteFolder={(folder) => setDeletingFolder(folder)}
            onDeleteFeed={(feed) => setDeletingFeed(feed)}
            onMoveFeed={(feedId, folderId) => {
              void (async () => {
                try {
                  await updateFeed(feedId, { folder_id: folderId });
                  feeds.reload();
                  allFeeds.reload();
                  folders.reload();
                  stats.reload();
                } catch (cause) {
                  setMessage(errorMessage(cause));
                }
              })();
            }}
            onRemoveFromFolder={(feed) => {
              void (async () => {
                try {
                  await updateFeed(feed.id, { folder_id: null });
                  feeds.reload();
                  allFeeds.reload();
                  folders.reload();
                  stats.reload();
                } catch (cause) {
                  setMessage(errorMessage(cause));
                }
              })();
            }}
            onRetry={() => {
              feeds.reload();
              folders.reload();
              stats.reload();
            }}
          />
        }
        list={
          <>
            <p className="visually-hidden" aria-live="polite">
              {selected
                ? t('list.selectedAnnounce', { title: selected.title })
                : ''}
            </p>
            {message && (
              <div className={styles.banner} role="alert">
                <span>{message}</span>
                <button type="button" onClick={() => setMessage(null)}>
                  {t('common.close')}
                </button>
              </div>
            )}
            <ArticleList
              articles={items}
              feedTitles={feedTitles}
              total={articles.data?.total ?? 0}
              lastSyncedAt={stats.data?.last_synced_at ?? null}
              loading={articles.loading}
              error={articles.error}
              selectedId={view.articleId}
              title={listTitle}
              onSelect={(articleId) => updateView({ articleId })}
              onToggleFavorite={(article) => void toggleFavorite(article)}
              onRetry={articles.reload}
            />
          </>
        }
        reader={
          selected ? (
            <Reader
              article={selected}
              feedTitle={feedTitles.get(selected.feed_id) ?? 'Feed'}
              feedSiteUrl={selectedFeed?.site_url ?? null}
              scale={scale}
              onCycleScale={cycleScale}
              onToggleFavorite={() => void toggleFavorite(selected)}
              onBack={() => updateView({ articleId: undefined })}
            />
          ) : (
            <p className="placeholder">{t('reader.empty')}</p>
          )
        }
      />

      <AddFeedModal
        open={addFeedOpen}
        folders={folders.data ?? []}
        onClose={() => setAddFeedOpen(false)}
        onCreated={() => {
          feeds.reload();
          allFeeds.reload();
          folders.reload();
          stats.reload();
          articles.reload();
          today.reload();
        }}
        onFolderCreated={() => folders.reload()}
      />

      {deletingFolder && (
        <ConfirmDialog
          title={t('folderPage.deleteTitle')}
          description={t('folderPage.deleteBody', {
            name: deletingFolder.name
          })}
          busy={folderBusy}
          onCancel={() => setDeletingFolder(null)}
          onConfirm={() => {
            void (async () => {
              setFolderBusy(true);
              try {
                await deleteFolder(deletingFolder.id);
                setDeletingFolder(null);
                folders.reload();
                feeds.reload();
                allFeeds.reload();
                stats.reload();
                articles.reload();
                today.reload();
              } catch (cause) {
                setMessage(errorMessage(cause));
              } finally {
                setFolderBusy(false);
              }
            })();
          }}
        />
      )}

      {deletingFeed && (
        <ConfirmDialog
          title={t('feedPage.deleteTitle')}
          description={t('feedPage.deleteBody', {
            title: deletingFeed.title
          })}
          busy={feedBusy}
          onCancel={() => setDeletingFeed(null)}
          onConfirm={() => {
            void (async () => {
              setFeedBusy(true);
              try {
                await deleteFeed(deletingFeed.id);
                if (view.feedId === deletingFeed.id) {
                  updateView({ feedId: undefined, articleId: undefined });
                } else if (selected?.feed_id === deletingFeed.id) {
                  updateView({ articleId: undefined });
                }
                setDeletingFeed(null);
                reloadCounters();
                articles.reload();
              } catch (cause) {
                setMessage(errorMessage(cause));
              } finally {
                setFeedBusy(false);
              }
            })();
          }}
        />
      )}
    </>
  );
}
