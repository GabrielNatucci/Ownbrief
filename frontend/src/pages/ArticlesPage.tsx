import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { markAllRead, setFavorite, setRead } from '../api/articles';
import { errorMessage } from '../api/client';
import { deleteFeed, syncAllFeeds, updateFeed } from '../api/feeds';
import { createFolder, deleteFolder, renameFolder } from '../api/folders';
import type { Article, FeedWithCounts, Folder } from '../api/types';
import { AddFeedModal } from '../components/feeds/AddFeedModal';
import { FeedScheduleDialog } from '../components/feeds/FeedScheduleDialog';
import { ArticleList } from '../components/list/ArticleList';
import { Reader, ReaderBack } from '../components/reader/Reader';
import { AppShell } from '../components/shell/AppShell';
import { Header } from '../components/shell/Header';
import { Sidebar } from '../components/sidebar/Sidebar';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { useArticle } from '../hooks/useArticle';
import { useArticles } from '../hooks/useArticles';
import { useFeeds } from '../hooks/useFeeds';
import { useFolders } from '../hooks/useFolders';
import { useHealth } from '../hooks/useHealth';
import { useReadStates } from '../hooks/useReadStates';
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
const COMPACT_LAYOUT = '(max-width: 819px)';
const NARROW_LAYOUT = '(max-width: 1179px)';

function getLayout() {
  if (window.matchMedia(COMPACT_LAYOUT).matches) return 'compact';
  return window.matchMedia(NARROW_LAYOUT).matches ? 'drawer' : 'desktop';
}

interface ArticleSnapshot {
  locationKey: string;
  article: Article;
}

function applyReadState(
  article: Article,
  isRead: boolean,
  revision?: number
): Article {
  if (
    article.read_revision !== undefined &&
    (revision === undefined || revision <= article.read_revision)
  ) {
    return article;
  }
  return { ...article, is_read: isRead, read_revision: revision };
}

export function ArticlesPage() {
  const { t, plural } = useI18n();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const mobileReaderEntry = location.state?.mobileReader === true;
  const view = useMemo(
    () => parseViewState(searchParams.toString()),
    [searchParams]
  );

  const [query, setQuery] = useState(view.q);
  const [syncing, setSyncing] = useState(false);
  const [markAllBusy, setMarkAllBusy] = useState(false);
  const [addFeedOpen, setAddFeedOpen] = useState(false);
  const [feedScheduleOpen, setFeedScheduleOpen] = useState(false);
  const [deletingFolder, setDeletingFolder] = useState<Folder | null>(null);
  const [folderBusy, setFolderBusy] = useState(false);
  const [deletingFeed, setDeletingFeed] = useState<FeedWithCounts | null>(null);
  const [feedBusy, setFeedBusy] = useState(false);
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(() => {
    const stored = window.localStorage.getItem('sidebar.open');
    return stored === null ? true : stored === 'true';
  });
  const [narrowSidebarOpen, setNarrowSidebarOpen] = useState(false);
  const [layout, setLayout] = useState(getLayout);
  const isNarrow = layout !== 'desktop';
  const sidebarOpen = isNarrow ? narrowSidebarOpen : desktopSidebarOpen;
  const drawerOpen = layout === 'drawer' && sidebarOpen;
  const [readBusy, setReadBusy] = useState(false);
  const readWritePending = useRef(false);
  const [savedArticle, setSavedArticle] = useState<ArticleSnapshot | null>(
    null
  );
  const selectedSnapshot = useRef<ArticleSnapshot | null>(null);
  const favoriteWrites = useRef(new Set<string>());
  const [pendingFavorites, setPendingFavorites] = useState(
    new Map<string, boolean>()
  );
  const [message, setMessage] = useState<string | null>(null);
  const searchTimer = useRef<number | undefined>(undefined);
  // Selection mirror updated synchronously, so rapid key presses never read a stale url.
  const selectionRef = useRef<string | undefined>(view.articleId);
  const itemsRef = useRef<Article[]>([]);
  selectionRef.current = view.articleId;
  const searchInputRef = useRef<HTMLInputElement>(null);
  const focusSearchOnReturn = useRef(false);

  useEffect(() => {
    const compact = window.matchMedia(COMPACT_LAYOUT);
    const narrow = window.matchMedia(NARROW_LAYOUT);
    const onChange = () => setLayout(getLayout());
    compact.addEventListener('change', onChange);
    narrow.addEventListener('change', onChange);
    return () => {
      compact.removeEventListener('change', onChange);
      narrow.removeEventListener('change', onChange);
    };
  }, []);

  const { observe: observeReadStates, reconcile } = useReadStates();
  const articles = useArticles(toArticleFilters(view), observeReadStates);
  const feeds = useFeeds(view.folderId);
  const allFeeds = useFeeds();
  const folders = useFolders();
  const stats = useStats();
  const today = useArticles(
    { publishedSince: startOfTodayUtc(), limit: 1 },
    observeReadStates
  );
  const health = useHealth();
  const { scale, cycle: cycleScale } = useTextScale();

  const updateView = useCallback(
    (patch: Partial<ArticleViewState>) => {
      const next = { ...view, ...patch };
      const opensReader =
        window.matchMedia(COMPACT_LAYOUT).matches &&
        !selectionRef.current &&
        Boolean(next.articleId);
      setSearchParams(new URLSearchParams(toSearchString(next).slice(1)), {
        replace: !opensReader,
        state:
          next.articleId && (opensReader || mobileReaderEntry)
            ? { mobileReader: true }
            : null
      });
      selectionRef.current = next.articleId;

      if ('filter' in patch || 'feedId' in patch || 'folderId' in patch) {
        setNarrowSidebarOpen(false);
      }
    },
    [view, setSearchParams, mobileReaderEntry]
  );

  const closeReader = useCallback(() => {
    if (mobileReaderEntry) {
      navigate(-1);
    } else {
      updateView({ articleId: undefined });
    }
  }, [mobileReaderEntry, navigate, updateView]);

  useEffect(() => {
    setQuery(view.q);
    window.clearTimeout(searchTimer.current);
    return () => window.clearTimeout(searchTimer.current);
  }, [view]);

  useEffect(() => {
    if (
      !narrowSidebarOpen &&
      (layout !== 'compact' || !view.articleId) &&
      focusSearchOnReturn.current
    ) {
      focusSearchOnReturn.current = false;
      searchInputRef.current?.focus();
    }
  }, [view.articleId, narrowSidebarOpen, layout]);

  const feedTitles = useMemo(() => {
    const map = new Map<string, string>();
    for (const feed of allFeeds.data ?? []) {
      map.set(feed.id, feed.title);
    }
    return map;
  }, [allFeeds.data]);

  const loadedItems = articles.data?.items.map(reconcile) ?? [];
  // A confirmed read removes the row even if the follow-up GET fails.
  const unreadItems =
    view.filter === 'unread'
      ? loadedItems.filter((article) => !article.is_read)
      : loadedItems;
  const total =
    (articles.data?.total ?? 0) - (loadedItems.length - unreadItems.length);
  const withPendingFavorite = (article: Article) => {
    const isFavorite = pendingFavorites.get(article.id);
    return isFavorite === undefined
      ? article
      : { ...article, is_favorite: isFavorite };
  };
  const items = pendingFavorites.size
    ? unreadItems.map(withPendingFavorite)
    : unreadItems;
  itemsRef.current = items;

  const inList = view.articleId
    ? (loadedItems.find((article) => article.id === view.articleId) ?? null)
    : null;
  const missingId = view.articleId && !inList ? view.articleId : undefined;
  const fetched = useArticle(missingId, observeReadStates);
  const cachedArticle =
    inList ??
    (fetched.data?.id === view.articleId ? fetched.data : null) ??
    (savedArticle?.locationKey === location.key ? savedArticle.article : null);
  const confirmedArticle = cachedArticle ? reconcile(cachedArticle) : null;
  selectedSnapshot.current = confirmedArticle
    ? { locationKey: location.key, article: confirmedArticle }
    : null;
  const selected = confirmedArticle
    ? withPendingFavorite(confirmedArticle)
    : null;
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

  const patchArticles = useCallback(
    (apply: (article: Article) => Article) => {
      fetched.mutate((current) => (current ? apply(current) : current));
      articles.mutate((current) =>
        current
          ? {
              ...current,
              // Keep local rows so a subsequent mark-unread can restore one.
              items: current.items.map(apply)
            }
          : current
      );

      // The selected article can leave the list before its detail request succeeds.
      const selected = selectedSnapshot.current;
      setSavedArticle((previous) => {
        if (selected) {
          const article = apply(selected.article);
          if (article !== selected.article) return { ...selected, article };
        }
        if (!previous) return null;
        const article = apply(previous.article);
        return article === previous.article
          ? previous
          : { ...previous, article };
      });
    },
    [articles.mutate, fetched.mutate]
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
      if (readWritePending.current) return;
      readWritePending.current = true;
      setReadBusy(true);
      setMessage(null);

      try {
        const saved = await setRead(article.id, !article.is_read);
        observeReadStates([saved]);
        patchArticles((item) =>
          item.id === article.id
            ? applyReadState(item, saved.is_read, saved.read_revision)
            : item
        );
        fetched.reload({ background: true });
        articles.reload({ background: true });
        reloadCounters();
      } catch (cause) {
        setMessage(errorMessage(cause));
      } finally {
        readWritePending.current = false;
        setReadBusy(false);
      }
    },
    [
      articles.reload,
      fetched.reload,
      observeReadStates,
      patchArticles,
      reloadCounters
    ]
  );

  const markAllDisabled = view.filter === 'favorites' || view.q.length > 0;
  const markAllHint =
    view.filter === 'favorites'
      ? t('header.markAllOffFavorites')
      : view.q
        ? t('header.markAllOffSearch')
        : t('header.markAllHint');

  const handleMarkAllRead = async () => {
    if (readWritePending.current) return;
    readWritePending.current = true;
    setMarkAllBusy(true);
    setMessage(null);
    try {
      const scope = view.feedId
        ? { feed_id: view.feedId }
        : view.folderId
          ? { folder_id: view.folderId }
          : { article_ids: items.map((article) => article.id) };
      const result = await markAllRead(scope);
      if (result.updated_article_ids?.length) {
        const updatedIds = new Set(result.updated_article_ids);
        observeReadStates(
          result.updated_article_ids.map((id) => ({
            id,
            is_read: true,
            read_revision: result.updated_article_revisions?.[id]
          }))
        );
        patchArticles((article) =>
          updatedIds.has(article.id)
            ? applyReadState(
                article,
                true,
                result.updated_article_revisions?.[article.id]
              )
            : article
        );
      }
      fetched.reload({ background: true });
      articles.reload({ background: true });
      reloadCounters();
      setMessage(plural('list.markAllDone', result.updated));
    } catch (cause) {
      setMessage(errorMessage(cause));
    } finally {
      readWritePending.current = false;
      setMarkAllBusy(false);
    }
  };

  const toggleFavorite = useCallback(
    async (article: Article) => {
      if (favoriteWrites.current.has(article.id)) return;
      favoriteWrites.current.add(article.id);
      const nextFavorite = !article.is_favorite;
      setPendingFavorites((current) =>
        new Map(current).set(article.id, nextFavorite)
      );

      try {
        const saved = await setFavorite(article.id, nextFavorite);
        observeReadStates([saved]);
        patchArticles((item) =>
          item.id === article.id
            ? { ...item, is_favorite: saved.is_favorite }
            : item
        );
        fetched.reload({ background: true });
        articles.reload({ background: true });
        reloadCounters();
      } catch (cause) {
        setMessage(errorMessage(cause));
      } finally {
        favoriteWrites.current.delete(article.id);
        setPendingFavorites((current) => {
          const next = new Map(current);
          next.delete(article.id);
          return next;
        });
      }
    },
    [
      articles.reload,
      fetched.reload,
      observeReadStates,
      patchArticles,
      reloadCounters
    ]
  );

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (feedScheduleOpen || event.defaultPrevented) return;
      const target = event.target as HTMLElement | null;
      const typing =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target?.isContentEditable === true;

      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        if (
          drawerOpen ||
          (layout === 'compact' && (view.articleId || narrowSidebarOpen))
        ) {
          focusSearchOnReturn.current = true;
          setNarrowSidebarOpen(false);
          if (layout === 'compact' && view.articleId) closeReader();
        } else {
          searchInputRef.current?.focus();
        }
        return;
      }

      if (typing || event.altKey || event.ctrlKey || event.metaKey) {
        return;
      }

      if (event.key === 'Escape') {
        if (isNarrow && narrowSidebarOpen) {
          setNarrowSidebarOpen(false);
        } else if (selectionRef.current) {
          closeReader();
        }
        return;
      }

      const currentItems = itemsRef.current;

      if (isNarrow && narrowSidebarOpen) return;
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

      const article =
        currentItems.find((item) => item.id === selectionRef.current) ??
        (selected?.id === selectionRef.current ? selected : null);
      if (!article) return;

      if (event.key === 'm' && !event.repeat) {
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
  }, [
    closeReader,
    drawerOpen,
    feedScheduleOpen,
    layout,
    isNarrow,
    narrowSidebarOpen,
    selected,
    toggleFavorite,
    toggleRead,
    updateView,
    view.articleId
  ]);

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
        drawerOpen={drawerOpen}
        compact={layout === 'compact'}
        articleId={view.articleId}
        onCloseSidebar={() => setNarrowSidebarOpen(false)}
        notification={
          message && (
            <div className={styles.banner} role="alert">
              <span>{message}</span>
              <button type="button" onClick={() => setMessage(null)}>
                {t('common.close')}
              </button>
            </div>
          )
        }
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
            markAllBusy={markAllBusy || readBusy}
            markAllDisabled={markAllDisabled}
            markAllHint={markAllHint}
            onMarkAllRead={() => void handleMarkAllRead()}
            sidebarOpen={sidebarOpen}
            drawerOpen={drawerOpen}
            onToggleSidebar={() => {
              if (isNarrow) {
                setNarrowSidebarOpen(!narrowSidebarOpen);
              } else {
                const open = !desktopSidebarOpen;
                setDesktopSidebarOpen(open);
                window.localStorage.setItem('sidebar.open', String(open));
              }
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
            onEditFeedSchedule={() => setFeedScheduleOpen(true)}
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
            <ArticleList
              articles={items}
              feedTitles={feedTitles}
              total={articles.error ? items.length : total}
              lastSyncedAt={stats.data?.last_synced_at ?? null}
              loading={articles.loading}
              error={articles.error}
              selectedId={view.articleId}
              title={listTitle}
              onSelect={(articleId) => updateView({ articleId })}
              onToggleFavorite={(article) => void toggleFavorite(article)}
              pendingFavorites={pendingFavorites}
              onRetry={() =>
                articles.reload({ background: articles.data !== null })
              }
            />
          </>
        }
        reader={
          selected ? (
            <Reader
              key={selected.id}
              article={selected}
              feedTitle={feedTitles.get(selected.feed_id) ?? 'Feed'}
              feedSiteUrl={selectedFeed?.site_url ?? null}
              scale={scale}
              onCycleScale={cycleScale}
              onToggleFavorite={() => void toggleFavorite(selected)}
              favoriteBusy={pendingFavorites.has(selected.id)}
              onToggleRead={() => void toggleRead(selected)}
              readBusy={readBusy || markAllBusy}
              onBack={closeReader}
            />
          ) : view.articleId ? (
            <div className={styles.readerPending}>
              <ReaderBack onBack={closeReader} />
              {fetched.error ? (
                <div role="alert">
                  <p>{fetched.error}</p>
                  <button type="button" onClick={() => fetched.reload()}>
                    {t('common.retry')}
                  </button>
                </div>
              ) : (
                <output>{t('common.loading')}</output>
              )}
            </div>
          ) : (
            <p className="placeholder">{t('reader.empty')}</p>
          )
        }
      />

      {feedScheduleOpen && (
        <FeedScheduleDialog
          onClose={() => setFeedScheduleOpen(false)}
          onSaved={() => {
            setFeedScheduleOpen(false);
            setMessage(t('feedSchedule.saved'));
          }}
        />
      )}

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
