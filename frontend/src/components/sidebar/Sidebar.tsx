import { Clock, FolderMinus, Pencil, Plus, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { ApiError, errorMessage } from '../../api/client';
import type { Folder } from '../../api/types';
import { useI18n } from '../../i18n';
import { feedMonogram } from '../../lib/monogram';
import { FILTERS } from '../../lib/query';
import { Brand } from '../ui/Brand';
import { CountBadge } from '../ui/CountBadge';
import { Monogram } from '../ui/Monogram';
import {
  AllArticlesIcon,
  CalendarIcon,
  FolderIcon,
  PlusCircleIcon,
  StarIcon,
  UnreadIcon
} from '../ui/icons';
import styles from './Sidebar.module.css';
import type { SidebarProps } from './types';

const FILTER_ICONS = {
  unread: UnreadIcon,
  all: AllArticlesIcon,
  favorites: StarIcon,
  today: CalendarIcon
};

const FILTER_ICON_CLASS = {
  unread: styles.iconUnread,
  all: styles.iconPurple,
  favorites: styles.iconFavorite,
  today: styles.iconGreen
};

const SKELETON_ROWS = [1, 2, 3, 4, 5];

// The draft folder row is not persisted yet, so it needs its own row key.
const CREATE_ROW_ID = '__new-folder__';

export function Sidebar({
  stats,
  folders,
  feeds,
  activeFilter,
  activeFolderId,
  activeFeedId,
  loading,
  error,
  todayCount = 0,
  onFilterChange,
  onFolderSelect,
  onFeedSelect,
  onAddFeed,
  onEditFeedSchedule,
  onRenameFolder,
  onDeleteFolder,
  onMoveFeed,
  onRemoveFromFolder,
  onDeleteFeed,
  onCreateFolder,
  onRetry
}: SidebarProps) {
  const { t } = useI18n();
  const [draggingFeed, setDraggingFeed] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  // Row id of the folder being edited, or CREATE_ROW_ID for the draft row.
  const [editingRowId, setEditingRowId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [editError, setEditError] = useState<{
    rowId: string;
    message: string;
  } | null>(null);
  const [savingRowId, setSavingRowId] = useState<string | null>(null);
  const editInputRef = useRef<HTMLInputElement>(null);
  const pencilRefs = useRef(new Map<string, HTMLButtonElement>());
  const addFolderRef = useRef<HTMLButtonElement>(null);
  const restoreFocusRef = useRef<string | null>(null);
  // A cancel unmounts the input; the flag stops the resulting blur from saving.
  const skipBlurRef = useRef(false);
  const pendingSaves = useRef(new Set<string>());
  const noFeedOrFolder =
    activeFeedId === undefined && activeFolderId === undefined;

  useEffect(() => {
    if (!editingRowId) return;
    const input = editInputRef.current;
    if (!input) return;
    input.focus();
    if (editingRowId !== CREATE_ROW_ID) {
      input.select();
    }
  }, [editingRowId]);

  // Keyboard users land back on the control that opened the field.
  useEffect(() => {
    if (editingRowId !== null) return;
    const rowId = restoreFocusRef.current;
    if (!rowId) return;
    restoreFocusRef.current = null;
    if (rowId === CREATE_ROW_ID) {
      addFolderRef.current?.focus();
    } else {
      pencilRefs.current.get(rowId)?.focus();
    }
  }, [editingRowId]);

  const startRename = (folder: Folder) => {
    skipBlurRef.current = false;
    setDraftName(folder.name);
    setEditError(null);
    setEditingRowId(folder.id);
  };

  const startCreate = () => {
    skipBlurRef.current = false;
    setDraftName('');
    setEditError(null);
    setEditingRowId(CREATE_ROW_ID);
  };

  const cancelEdit = (rowId: string) => {
    skipBlurRef.current = true;
    restoreFocusRef.current = rowId;
    setEditingRowId(null);
    setEditError(null);
  };

  const errorFor = (cause: unknown) =>
    cause instanceof ApiError && cause.status === 409
      ? t('folderPage.duplicate')
      : errorMessage(cause);

  const commitRename = async (folder: Folder, fromKeyboard: boolean) => {
    if (pendingSaves.current.has(folder.id)) return;
    const value = draftName.trim();

    if (!value) {
      setEditError({ rowId: folder.id, message: t('folderPage.emptyName') });
      return;
    }

    if (value === folder.name) {
      cancelEdit(folder.id);
      return;
    }

    pendingSaves.current.add(folder.id);
    setSavingRowId(folder.id);
    try {
      await onRenameFolder(folder, value);
      pendingSaves.current.delete(folder.id);
      setSavingRowId(null);
      // Another row may have taken over the field while this saved.
      setEditingRowId((current) => {
        if (current !== folder.id) return current;
        if (fromKeyboard) {
          restoreFocusRef.current = folder.id;
        }
        return null;
      });
      setEditError((current) =>
        current?.rowId === folder.id ? null : current
      );
    } catch (cause) {
      pendingSaves.current.delete(folder.id);
      setSavingRowId(null);
      setEditError({ rowId: folder.id, message: errorFor(cause) });
    }
  };

  const commitCreate = async (fromKeyboard: boolean) => {
    if (pendingSaves.current.has(CREATE_ROW_ID)) return;
    const value = draftName.trim();

    if (!value) {
      // Enter on an empty draft is a validation error; leaving the field is a cancel.
      if (fromKeyboard) {
        setEditError({
          rowId: CREATE_ROW_ID,
          message: t('folderPage.emptyName')
        });
      } else {
        cancelEdit(CREATE_ROW_ID);
      }
      return;
    }

    pendingSaves.current.add(CREATE_ROW_ID);
    setSavingRowId(CREATE_ROW_ID);
    try {
      await onCreateFolder(value);
      pendingSaves.current.delete(CREATE_ROW_ID);
      setSavingRowId(null);
      setEditingRowId((current) =>
        current === CREATE_ROW_ID ? null : current
      );
      setEditError((current) =>
        current?.rowId === CREATE_ROW_ID ? null : current
      );
    } catch (cause) {
      pendingSaves.current.delete(CREATE_ROW_ID);
      setSavingRowId(null);
      setEditError({ rowId: CREATE_ROW_ID, message: errorFor(cause) });
    }
  };

  const isCreating = editingRowId === CREATE_ROW_ID;
  const isCreatingSaving = savingRowId === CREATE_ROW_ID;
  const createError =
    editError?.rowId === CREATE_ROW_ID ? editError.message : null;

  const counts: Record<string, number> = {
    unread: stats?.unread ?? 0,
    all: stats?.articles ?? 0,
    favorites: stats?.favorites ?? 0,
    today: todayCount
  };

  return (
    <nav className={styles.sidebar} aria-label={t('sidebar.filters')}>
      <Brand />
      <div className={styles.scroll}>
        <section className={styles.group} aria-label={t('sidebar.filters')}>
          <h2 className={styles.groupTitle}>{t('sidebar.filters')}</h2>
          <ul className={styles.list}>
            {FILTERS.map((value) => {
              const Icon = FILTER_ICONS[value];
              const isActive = noFeedOrFolder && activeFilter === value;
              const count = counts[value] ?? 0;
              const label =
                value === 'all'
                  ? t('filters.allSidebar')
                  : t(`filters.${value}`);

              return (
                <li key={value}>
                  <button
                    type="button"
                    className={`${styles.item} ${isActive ? styles.active : ''}`}
                    aria-current={isActive ? 'true' : undefined}
                    aria-label={t('filters.countAria', { label, count })}
                    onClick={() => onFilterChange(value)}
                  >
                    <Icon
                      className={`${styles.icon} ${FILTER_ICON_CLASS[value]}`}
                    />
                    <span className={styles.name}>{label}</span>
                    <CountBadge
                      count={count}
                      accent={value === 'unread' && isActive}
                    />
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <section className={styles.group} aria-label={t('sidebar.feeds')}>
          <div className={styles.groupHeader}>
            <h2 className={styles.groupTitle}>{t('sidebar.feeds')}</h2>
            <span className={styles.groupMeta}>
              {t('sidebar.activeFeeds', { count: feeds.length })}
            </span>
          </div>

          {loading && (
            <div aria-busy="true" aria-label={t('sidebar.loadingFeeds')}>
              {SKELETON_ROWS.map((row) => (
                <div key={row} className={styles.skeletonRow} />
              ))}
            </div>
          )}

          {!loading && error && (
            <div className={styles.errorBox} role="alert">
              <p>{error}</p>
              <button type="button" className={styles.retry} onClick={onRetry}>
                {t('common.retry')}
              </button>
            </div>
          )}

          {!loading && !error && feeds.length === 0 && (
            <p className={styles.empty}>{t('sidebar.noFeeds')}</p>
          )}

          {!loading && !error && feeds.length > 0 && (
            <ul className={styles.list}>
              {feeds.map((feed) => {
                const monogram = feedMonogram(feed.title);
                const isActive = activeFeedId === feed.id;

                return (
                  <li key={feed.id}>
                    <div
                      className={`${styles.feedRow} ${
                        isActive ? styles.feedRowActive : ''
                      }`}
                    >
                      <button
                        type="button"
                        draggable
                        title={t('sidebar.dragHint')}
                        className={`${styles.item} ${styles.feedButton} ${
                          isActive ? styles.active : ''
                        } ${draggingFeed === feed.id ? styles.dragging : ''}`}
                        aria-current={isActive ? 'true' : undefined}
                        aria-label={t('sidebar.feedAria', {
                          title: feed.title,
                          count: feed.unread_count
                        })}
                        onClick={() =>
                          onFeedSelect(isActive ? undefined : feed.id)
                        }
                        onDragStart={(event) => {
                          event.dataTransfer.setData('text/plain', feed.id);
                          event.dataTransfer.effectAllowed = 'move';
                          setDraggingFeed(feed.id);
                        }}
                        onDragEnd={() => {
                          setDraggingFeed(null);
                          setDropTarget(null);
                        }}
                      >
                        <Monogram
                          initials={monogram.initials}
                          color={monogram.color}
                        />
                        <span
                          className={`${styles.name} ${feed.last_error ? styles.muted : ''}`}
                        >
                          {feed.title}
                        </span>
                        <CountBadge count={feed.unread_count} />
                      </button>

                      {activeFolderId && feed.folder_id && (
                        <button
                          type="button"
                          className={`${styles.rowAction} ${styles.feedAction}`}
                          aria-label={`${t('sidebar.removeFromFolder')}: ${feed.title}`}
                          onClick={() => onRemoveFromFolder(feed)}
                        >
                          <FolderMinus size={11} strokeWidth={1.75} />
                        </button>
                      )}

                      <button
                        type="button"
                        className={`${styles.rowAction} ${styles.feedAction}`}
                        aria-label={`${t('sidebar.deleteFeed')}: ${feed.title}`}
                        title={t('sidebar.deleteFeed')}
                        onClick={() => onDeleteFeed(feed)}
                      >
                        <Trash2 size={11} />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className={styles.group} aria-label={t('sidebar.folders')}>
          <div className={`${styles.groupHeader} ${styles.groupHeaderLead}`}>
            <button
              type="button"
              ref={addFolderRef}
              className={styles.addFolder}
              aria-label={t('folderPage.createTitle')}
              title={t('folderPage.createTitle')}
              onClick={startCreate}
            >
              <Plus size={12} strokeWidth={2.5} />
            </button>
            <h2 className={styles.groupTitle}>{t('sidebar.folders')}</h2>
          </div>

          {folders.length === 0 && !loading && !isCreating && (
            <p className={styles.empty}>{t('sidebar.noFolders')}</p>
          )}

          {(folders.length > 0 || isCreating) && (
            <ul className={styles.list}>
              {isCreating && (
                <li>
                  <div
                    className={`${styles.folderRow} ${styles.folderRowEditing}`}
                  >
                    <div className={styles.folderLink}>
                      <FolderIcon
                        className={`${styles.icon} ${styles.iconFolder}`}
                      />
                      <input
                        ref={editInputRef}
                        className={styles.nameInput}
                        value={draftName}
                        aria-label={t('folderPage.createLabel')}
                        placeholder={t('folderPage.createPlaceholder')}
                        aria-invalid={createError ? true : undefined}
                        aria-describedby={
                          createError ? 'folder-create-error' : undefined
                        }
                        readOnly={isCreatingSaving}
                        onChange={(event) => {
                          setDraftName(event.target.value);
                          if (createError) setEditError(null);
                        }}
                        onBlur={() => {
                          if (skipBlurRef.current) {
                            skipBlurRef.current = false;
                            return;
                          }
                          void commitCreate(false);
                        }}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter') {
                            event.preventDefault();
                            void commitCreate(true);
                          }
                          if (event.key === 'Escape') {
                            event.preventDefault();
                            cancelEdit(CREATE_ROW_ID);
                          }
                        }}
                      />
                    </div>

                    <span className={styles.folderCount} />
                  </div>

                  {createError && (
                    <p
                      id="folder-create-error"
                      className={styles.editError}
                      role="alert"
                    >
                      {createError}
                    </p>
                  )}
                </li>
              )}
              {folders.map((folder) => {
                const isActive = activeFolderId === folder.id;
                const isEditing = editingRowId === folder.id;
                const isSaving = savingRowId === folder.id;
                const rowError =
                  editError?.rowId === folder.id ? editError.message : null;

                return (
                  <li
                    key={folder.id}
                    className={
                      dropTarget === folder.id ? styles.dropTarget : undefined
                    }
                    onDragOver={(event) => {
                      if (!draggingFeed) return;
                      event.preventDefault();
                      event.dataTransfer.dropEffect = 'move';
                      setDropTarget(folder.id);
                    }}
                    onDragLeave={() => {
                      setDropTarget((current) =>
                        current === folder.id ? null : current
                      );
                    }}
                    onDrop={(event) => {
                      event.preventDefault();
                      const feedId = event.dataTransfer.getData('text/plain');
                      setDropTarget(null);
                      setDraggingFeed(null);
                      if (feedId) {
                        onMoveFeed(feedId, folder.id);
                      }
                    }}
                  >
                    <div
                      className={`${styles.folderRow} ${
                        isEditing ? styles.folderRowEditing : ''
                      }`}
                    >
                      {isEditing ? (
                        <div
                          className={`${styles.folderLink} ${isActive ? styles.activeRow : ''}`}
                        >
                          <FolderIcon
                            className={`${styles.icon} ${styles.iconFolder}`}
                          />
                          <input
                            ref={editInputRef}
                            className={styles.nameInput}
                            value={draftName}
                            aria-label={t('folderPage.renameLabel', {
                              name: folder.name
                            })}
                            aria-invalid={rowError ? true : undefined}
                            aria-describedby={
                              rowError
                                ? `folder-rename-error-${folder.id}`
                                : undefined
                            }
                            readOnly={isSaving}
                            onChange={(event) => {
                              setDraftName(event.target.value);
                              if (rowError) setEditError(null);
                            }}
                            onBlur={() => {
                              if (skipBlurRef.current) {
                                skipBlurRef.current = false;
                                return;
                              }
                              void commitRename(folder, false);
                            }}
                            onKeyDown={(event) => {
                              if (event.key === 'Enter') {
                                event.preventDefault();
                                void commitRename(folder, true);
                              }
                              if (event.key === 'Escape') {
                                event.preventDefault();
                                cancelEdit(folder.id);
                              }
                            }}
                          />
                        </div>
                      ) : (
                        <button
                          type="button"
                          className={`${styles.folderLink} ${isActive ? styles.activeRow : ''}`}
                          aria-current={isActive ? 'true' : undefined}
                          aria-label={t('sidebar.folderAria', {
                            name: folder.name,
                            count: folder.unread_count
                          })}
                          onClick={() =>
                            onFolderSelect(isActive ? undefined : folder.id)
                          }
                        >
                          <FolderIcon
                            className={`${styles.icon} ${styles.iconFolder}`}
                          />
                          <span className={styles.name}>{folder.name}</span>
                        </button>
                      )}

                      <span className={styles.folderCount}>
                        {folder.unread_count}
                      </span>

                      {!isEditing && (
                        <>
                          <button
                            type="button"
                            ref={(node) => {
                              if (node) {
                                pencilRefs.current.set(folder.id, node);
                              } else {
                                pencilRefs.current.delete(folder.id);
                              }
                            }}
                            className={styles.rowAction}
                            aria-label={`${t('folderPage.rename')}: ${folder.name}`}
                            onClick={() => startRename(folder)}
                          >
                            <Pencil size={11} />
                          </button>
                          <button
                            type="button"
                            className={styles.rowAction}
                            aria-label={`${t('folderPage.deleteFolder')}: ${folder.name}`}
                            onClick={() => onDeleteFolder(folder)}
                          >
                            <Trash2 size={11} />
                          </button>
                        </>
                      )}
                    </div>

                    {isEditing && rowError && (
                      <p
                        id={`folder-rename-error-${folder.id}`}
                        className={styles.editError}
                        role="alert"
                      >
                        {rowError}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      <footer className={styles.footer}>
        <button type="button" className={styles.addFeed} onClick={onAddFeed}>
          <PlusCircleIcon className={styles.addIcon} />
          {t('sidebar.addFeed')}
        </button>
        <button
          type="button"
          className={styles.schedule}
          onClick={onEditFeedSchedule}
          aria-haspopup="dialog"
        >
          <Clock size={16} aria-hidden="true" />
          {t('feedSchedule.title')}
        </button>
      </footer>
    </nav>
  );
}
