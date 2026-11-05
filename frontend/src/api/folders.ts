import { buildQuery, request } from './client';
import type { Folder, UUID } from './types';

export function listFolders(limit = 100): Promise<Folder[]> {
  return request<Folder[]>(`/folders${buildQuery({ limit })}`);
}

export function getFolder(folderId: UUID): Promise<Folder> {
  return request<Folder>(`/folders/${folderId}`);
}

export function createFolder(name: string): Promise<Folder> {
  return request<Folder>('/folders', {
    method: 'POST',
    body: JSON.stringify({ name })
  });
}

export function renameFolder(folderId: UUID, name: string): Promise<Folder> {
  return request<Folder>(`/folders/${folderId}`, {
    method: 'PATCH',
    body: JSON.stringify({ name })
  });
}

export function deleteFolder(folderId: UUID): Promise<void> {
  return request<void>(`/folders/${folderId}`, { method: 'DELETE' });
}
