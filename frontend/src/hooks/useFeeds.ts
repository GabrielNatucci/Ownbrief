import { listFeeds } from '../api/feeds';
import type { FeedWithCounts, UUID } from '../api/types';
import { type Resource, useResource } from './useResource';

export function useFeeds(folderId?: UUID): Resource<FeedWithCounts[]> {
  return useResource(() => listFeeds(folderId), String(folderId ?? 'all'));
}
