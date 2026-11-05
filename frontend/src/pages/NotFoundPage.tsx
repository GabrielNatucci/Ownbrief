import { Link } from 'react-router-dom';
import { useI18n } from '../i18n';

export function NotFoundPage() {
  const { t } = useI18n();

  return (
    <main style={{ padding: 32 }}>
      <h1>{t('notFound.title')}</h1>
      <Link to="/articles">{t('notFound.back')}</Link>
    </main>
  );
}
