import type { ReactNode } from 'react';
import styles from './AppShell.module.css';

interface AppShellProps {
  header: ReactNode;
  sidebar: ReactNode;
  list: ReactNode;
  reader: ReactNode;
  sidebarOpen?: boolean;
}

export function AppShell({
  header,
  sidebar,
  list,
  reader,
  sidebarOpen = false
}: AppShellProps) {
  return (
    <div className={styles.shell}>
      <header className={styles.header}>{header}</header>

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
