export type UUID = string;

export interface Article {
  id: UUID;
  feed_id: UUID;
  title: string;
  link: string;
  guid: string;
  description: string | null;
  author: string | null;
  content: string | null;
  published_at: string;
  is_read: boolean;
  read_revision?: number;
  is_favorite: boolean;
  created_at: string;
}

export interface ArticleList {
  items: Article[];
  total: number;
  limit: number;
  offset: number;
  has_more: boolean;
}

export interface Feed {
  id: UUID;
  title: string;
  url: string;
  site_url: string | null;
  description: string | null;
  folder_id: UUID | null;
  last_synced_at: string | null;
  last_error: string | null;
  created_at: string;
}

/** Listing only: the create and detail endpoints do not return counters. */
export interface FeedWithCounts extends Feed {
  unread_count: number;
}

export interface FeedSyncResult {
  synced: number;
  failed: number;
  new_articles: number;
  error: string | null;
}

export interface FeedSyncSummary {
  synced: number;
  failed: number;
  new_articles: number;
}

export interface FolderRecord {
  id: UUID;
  name: string;
  created_at: string;
}

export interface Folder extends FolderRecord {
  feeds_count: number;
  unread_count: number;
}

export interface Stats {
  folders: number;
  feeds: number;
  feeds_with_error: number;
  articles: number;
  unread: number;
  favorites: number;
  last_synced_at: string | null;
}

export interface Health {
  status: string;
  version: string;
  database: string;
}

export interface FieldError {
  field: string;
  message: string;
}

export interface ApiErrorBody {
  detail: string;
  errors?: FieldError[];
}
