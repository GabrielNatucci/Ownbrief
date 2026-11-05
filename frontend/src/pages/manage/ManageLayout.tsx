import { Link, NavLink, Outlet } from 'react-router-dom';
import styles from './ManageLayout.module.css';

const TABS = [
  { to: '/manage/feeds', label: 'Feeds' },
  { to: '/manage/folders', label: 'Pastas' }
];

export function ManageLayout() {
  return (
    <div className={styles.layout}>
      <header className={styles.topbar}>
        <Link className={styles.back} to="/articles">
          ‹ Artigos
        </Link>
        <h1 className={styles.title}>Gerenciar</h1>
        <nav className={styles.tabs} aria-label="Seções de gerenciamento">
          {TABS.map((tab) => (
            <NavLink
              key={tab.to}
              to={tab.to}
              className={({ isActive }) =>
                `${styles.tab} ${isActive ? styles.tabActive : ''}`
              }
            >
              {tab.label}
            </NavLink>
          ))}
        </nav>
      </header>

      <div className={styles.content}>
        <Outlet />
      </div>
    </div>
  );
}
