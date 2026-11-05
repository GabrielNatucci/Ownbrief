import { request } from './client';
import type { Health, Stats } from './types';

export function getStats(): Promise<Stats> {
  return request<Stats>('/stats');
}

export function getHealth(): Promise<Health> {
  return fetch(
    `${(import.meta.env.VITE_API_URL ?? 'http://localhost:8000').replace(/\/$/, '')}/health`
  ).then((response) => response.json() as Promise<Health>);
}
