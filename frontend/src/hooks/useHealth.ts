import { useEffect } from 'react';
import { getHealth } from '../api/stats';
import { useResource } from './useResource';

const POLL_MS = 30_000;

export function useHealth() {
  const health = useResource(getHealth, 'health');
  const reload = health.reload;

  useEffect(() => {
    const timer = window.setInterval(reload, POLL_MS);
    return () => window.clearInterval(timer);
  }, [reload]);

  return { online: health.error === null, checking: health.loading };
}
