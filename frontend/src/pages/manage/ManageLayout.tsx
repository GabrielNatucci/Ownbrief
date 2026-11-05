import { Link, NavLink, Outlet } from 'react-router-dom';
import { useI18n } from '../../i18n';
import styles from './ManageLayout.module.css';

export function ManageLayout() {
  const { t } = useI18n();

  const tabs = [
    { to: '/manage/feeds', label: t('manage.feedsTab') },
    { to: '/manage/folders', label: t('manage.foldersTab') }
  ];

  return (
    <div className={styles.layout}>
      <header className={styles.topbar}>
        <Link className={styles.back} to="/articles">
          {t('manage.back')}
        </Link>
        <h1 className={styles.title}>{t('manage.title')}</h1>
        <nav className={styles.tabs} aria-label={t('manage.tabsLabel')}>
          {tabs.map((tab) => (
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
