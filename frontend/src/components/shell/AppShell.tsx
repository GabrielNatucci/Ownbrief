import type { ReactNode } from 'react';
import styles from './AppShell.module.css';

interface AppShellProps {
  header: ReactNode;
  sidebar: ReactNode;
  list: ReactNode;
  reader: ReactNode;
  sidebarOpen?: boolean;
  view?: 'list' | 'reader';
  onCloseSidebar?: () => void;
}

export function AppShell({
  header,
  sidebar,
  list,
  reader,
  sidebarOpen = false,
  view = 'list',
  onCloseSidebar
}: AppShellProps) {
  return (
    <div
      className={styles.shell}
      data-view={view}
      data-sidebar={sidebarOpen ? 'open' : 'closed'}
    >
      <header className={styles.header}>{header}</header>

      {sidebarOpen && (
        <button
          type="button"
          className={styles.backdrop}
          aria-label="Fechar menu"
          onClick={onCloseSidebar}
        />
      )}

      <aside
        id="app-sidebar"
        className={`${styles.sidebar} ${sidebarOpen ? styles.sidebarOpen : ''}`}
        aria-label="Filtros, feeds e pastas"
      >
        {sidebar}
      </aside>

      <section className={styles.list} aria-label="Artigos">
        {list}
      </section>

      <main className={styles.reader} aria-label="Leitura">
        {reader}
      </main>
    </div>
  );
}
