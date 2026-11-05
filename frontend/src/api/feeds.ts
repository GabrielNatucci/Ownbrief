import { buildQuery, request } from './client';
import type {
  Feed,
  FeedSyncResult,
  FeedSyncSummary,
  FeedWithCounts,
  UUID
} from './types';

export interface CreateFeedPayload {
  url: string;
  folder_id?: UUID | null;
  title?: string | null;
}

export interface UpdateFeedPayload {
  title?: string;
  folder_id?: UUID | null;
}

export function listFeeds(folderId?: UUID): Promise<FeedWithCounts[]> {
  return request<FeedWithCounts[]>(
    `/feeds${buildQuery({ folder_id: folderId })}`
  );
}

export function getFeed(feedId: UUID): Promise<Feed> {
  return request<Feed>(`/feeds/${feedId}`);
}

export function createFeed(payload: CreateFeedPayload): Promise<Feed> {
  return request<Feed>('/feeds', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export function updateFeed(
  feedId: UUID,
  payload: UpdateFeedPayload
): Promise<Feed> {
  return request<Feed>(`/feeds/${feedId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload)
  });
}

export function deleteFeed(feedId: UUID): Promise<void> {
  return request<void>(`/feeds/${feedId}`, { method: 'DELETE' });
}

export function syncFeed(feedId: UUID): Promise<FeedSyncResult> {
  return request<FeedSyncResult>(`/feeds/${feedId}/sync`, { method: 'POST' });
}

export function syncAllFeeds(): Promise<FeedSyncSummary> {
  return request<FeedSyncSummary>('/feeds/sync', { method: 'POST' });
}
