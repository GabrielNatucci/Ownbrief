import { getStats } from '../api/stats';
import type { Stats } from '../api/types';
import { type Resource, useResource } from './useResource';

export function useStats(): Resource<Stats> {
  return useResource(getStats, 'stats');
}
