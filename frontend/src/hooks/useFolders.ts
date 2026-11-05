import { listFolders } from '../api/folders';
import type { Folder } from '../api/types';
import { type Resource, useResource } from './useResource';

export function useFolders(): Resource<Folder[]> {
  return useResource(() => listFolders(), 'folders');
}
