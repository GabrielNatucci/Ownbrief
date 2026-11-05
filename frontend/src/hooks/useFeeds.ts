import { listFeeds } from '../api/feeds';
import type { Feed, UUID } from '../api/types';
import { type Resource, useResource } from './useResource';

export function useFeeds(folderId?: UUID): Resource<Feed[]> {
  return useResource(() => listFeeds(folderId), String(folderId ?? 'all'));
}
