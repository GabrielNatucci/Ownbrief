import { Navigate, Route, Routes } from 'react-router-dom';
import { ArticlesPage } from './pages/ArticlesPage';
import { ManagePage } from './pages/ManagePage';
import { NotFoundPage } from './pages/NotFoundPage';

export function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/articles" replace />} />
      <Route path="/articles" element={<ArticlesPage />} />
      <Route path="/manage" element={<ManagePage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
