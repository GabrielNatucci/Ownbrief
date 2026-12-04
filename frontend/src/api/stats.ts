import { API_BASE_URL, ApiError, request } from './client';
import type { Health, Stats } from './types';

export function getStats(): Promise<Stats> {
  return request<Stats>('/stats');
}

export async function getHealth(): Promise<Health> {
  const response = await fetch(`${API_BASE_URL}/health`);
  if (!response.ok) {
    throw new ApiError(response.status, response.statusText);
  }
  return (await response.json()) as Health;
}
