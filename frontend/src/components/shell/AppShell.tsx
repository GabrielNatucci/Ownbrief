import type { ReactNode } from 'react';
import styles from './AppShell.module.css';

interface AppShellProps {
  sidebar: ReactNode;
  list: ReactNode;
  reader: ReactNode;
  sidebarOpen?: boolean;
}

export function AppShell({
  sidebar,
  list,
  reader,
  sidebarOpen = false
}: AppShellProps) {
  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <span className={styles.brand}>RSS</span>
        <span className={styles.headerCenter}>filtros e sincronização</span>
        <span className={styles.headerRight}>busca</span>
      </header>

      <aside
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
