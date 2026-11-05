import { buildQuery, request } from './client';
import type { Folder, FolderRecord, UUID } from './types';

export function listFolders(limit = 100): Promise<Folder[]> {
  return request<Folder[]>(`/folders${buildQuery({ limit })}`);
}

export function getFolder(folderId: UUID): Promise<FolderRecord> {
  return request<FolderRecord>(`/folders/${folderId}`);
}

export function createFolder(name: string): Promise<FolderRecord> {
  return request<FolderRecord>('/folders', {
    method: 'POST',
    body: JSON.stringify({ name })
  });
}

export function renameFolder(
  folderId: UUID,
  name: string
): Promise<FolderRecord> {
  return request<FolderRecord>(`/folders/${folderId}`, {
    method: 'PATCH',
    body: JSON.stringify({ name })
  });
}

export function deleteFolder(folderId: UUID): Promise<void> {
  return request<void>(`/folders/${folderId}`, { method: 'DELETE' });
}
