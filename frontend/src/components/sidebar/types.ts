import type { FeedWithCounts, Folder, Stats } from '../../api/types';
import type { ArticleFilter } from '../../lib/query';

export interface SidebarProps {
  stats: Stats | null;
  folders: Folder[];
  feeds: FeedWithCounts[];
  activeFilter: ArticleFilter;
  activeFolderId?: string;
  activeFeedId?: string;
  todayCount?: number;
  loading: boolean;
  error: string | null;
  onFilterChange: (filter: ArticleFilter) => void;
  onFolderSelect: (folderId: string | undefined) => void;
  onFeedSelect: (feedId: string | undefined) => void;
  onAddFeed: () => void;
  onRenameFolder: (folder: Folder) => void;
  onDeleteFolder: (folder: Folder) => void;
  onMoveFeed: (feedId: string, folderId: string) => void;
  onCreateFolder: () => void;
  onRetry: () => void;
}
