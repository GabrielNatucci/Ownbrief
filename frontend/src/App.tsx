import { Navigate, Route, Routes } from 'react-router-dom';
import { ArticlesPage } from './pages/ArticlesPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { FeedManagerPage } from './pages/manage/FeedManagerPage';
import { FolderManagerPage } from './pages/manage/FolderManagerPage';
import { ManageLayout } from './pages/manage/ManageLayout';

export function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/articles" replace />} />
      <Route path="/articles" element={<ArticlesPage />} />
      <Route path="/manage" element={<ManageLayout />}>
        <Route index element={<Navigate to="feeds" replace />} />
        <Route path="feeds" element={<FeedManagerPage />} />
        <Route path="folders" element={<FolderManagerPage />} />
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
