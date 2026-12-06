import {
  type KeyboardEvent,
  type ReactNode,
  useCallback,
  useLayoutEffect,
  useRef
} from 'react';
import { useI18n } from '../../i18n';
import styles from './AppShell.module.css';

interface AppShellProps {
  header: ReactNode;
  sidebar: ReactNode;
  list: ReactNode;
  reader: ReactNode;
  notification?: ReactNode;
  sidebarOpen?: boolean;
  drawerOpen?: boolean;
  compact?: boolean;
  articleId?: string;
  onCloseSidebar?: () => void;
}

export function AppShell({
  header,
  sidebar,
  list,
  reader,
  notification,
  sidebarOpen = false,
  drawerOpen = false,
  compact = false,
  articleId,
  onCloseSidebar
}: AppShellProps) {
  const { t } = useI18n();
  const headerRef = useRef<HTMLElement>(null);
  const sidebarRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLElement>(null);
  const readerRef = useRef<HTMLElement>(null);
  const previous = useRef({ articleId, sidebarOpen, drawerOpen: false });
  const covered = drawerOpen ? { inert: '' } : {};
  const coveredPane =
    compact && sidebarOpen ? { inert: '', 'aria-hidden': true } : covered;
  const sidebarToggle = useCallback(
    () =>
      headerRef.current?.querySelector<HTMLButtonElement>(
        '[aria-controls="app-sidebar"]'
      ),
    []
  );

  useLayoutEffect(() => {
    const last = previous.current;
    previous.current = { articleId, sidebarOpen, drawerOpen };

    if (drawerOpen && !last.drawerOpen) {
      sidebarRef.current?.focus({ preventScroll: true });
      return;
    }
    if (last.drawerOpen && !drawerOpen && !sidebarOpen) {
      sidebarToggle()?.focus({ preventScroll: true });
      return;
    }
    if (!compact) return;

    if (sidebarOpen && !last.sidebarOpen) {
      sidebarRef.current?.focus({ preventScroll: true });
    } else if (
      !sidebarOpen &&
      articleId &&
      (!last.articleId || last.sidebarOpen)
    ) {
      readerRef.current?.focus({ preventScroll: true });
    } else if (
      !sidebarOpen &&
      !articleId &&
      (last.articleId || last.sidebarOpen)
    ) {
      const row = last.articleId
        ? listRef.current?.querySelector<HTMLButtonElement>(
            `[data-article-id="${CSS.escape(last.articleId)}"]`
          )
        : null;
      (row ?? listRef.current)?.focus({ preventScroll: true });
    }
  }, [articleId, sidebarOpen, drawerOpen, compact, sidebarToggle]);

  const keepFocusInDrawer = (event: KeyboardEvent<HTMLDivElement>) => {
    if (
      !drawerOpen ||
      event.key !== 'Tab' ||
      event.defaultPrevented ||
      event.ctrlKey ||
      event.altKey ||
      event.metaKey
    )
      return;
    const controls =
      sidebarRef.current?.querySelectorAll<HTMLElement>(
        'button, input, select, textarea, a[href], [tabindex]'
      ) ?? [];
    const tabStops = [sidebarToggle(), ...controls].filter(
      (control): control is HTMLElement =>
        !!control &&
        control.tabIndex >= 0 &&
        !control.matches(':disabled') &&
        control.getClientRects().length > 0 &&
        getComputedStyle(control).visibility === 'visible'
    );
    if (!tabStops.length) return;
    const index = tabStops.indexOf(document.activeElement as HTMLElement);
    // The drawer itself starts between its header toggle and first control.
    const position = index === -1 && event.shiftKey ? 1 : Math.max(index, 0);
    const nextIndex =
      (position + (event.shiftKey ? -1 : 1) + tabStops.length) %
      tabStops.length;
    event.preventDefault();
    tabStops[nextIndex]?.focus();
  };

  return (
    <div
      className={styles.shell}
      data-view={articleId ? 'reader' : 'list'}
      data-sidebar={sidebarOpen ? 'open' : 'closed'}
      onKeyDown={keepFocusInDrawer}
    >
      <header ref={headerRef} className={styles.header}>
        {header}
      </header>

      {notification && (
        <div className={styles.notification} {...covered}>
          {notification}
        </div>
      )}

      {sidebarOpen && (
        <button
          type="button"
          className={styles.backdrop}
          aria-label={t('shell.closeMenu')}
          tabIndex={-1}
          onClick={onCloseSidebar}
        />
      )}

      <aside
        ref={sidebarRef}
        id="app-sidebar"
        {...(sidebarOpen ? {} : { inert: '' })}
        className={styles.sidebar}
        aria-hidden={compact && !sidebarOpen ? true : undefined}
        aria-label={t('shell.sidebar')}
        tabIndex={-1}
      >
        {sidebar}
      </aside>

      <section
        ref={listRef}
        {...coveredPane}
        className={styles.list}
        aria-label={t('shell.list')}
        tabIndex={-1}
      >
        {list}
      </section>

      <main
        ref={readerRef}
        {...coveredPane}
        className={styles.reader}
        aria-label={t('shell.reader')}
        tabIndex={-1}
      >
        {reader}
      </main>
    </div>
  );
}
