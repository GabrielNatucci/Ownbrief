import { useCallback, useEffect, useRef, useState } from 'react';
import { errorMessage } from '../api/client';

export interface Resource<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  reload: () => void;
  mutate: (updater: (current: T | null) => T | null) => void;
}

type Loader<T> = (signature: string) => Promise<T>;

/**
 * Runs `load` whenever `key` changes or `reload` is called. `key` must be the
 * serialized form of the inputs, so object filters do not loop forever.
 *
 * The loader receives the signature so the effect has a genuine dependency;
 * callers usually ignore the argument (`() => listArticles(filters)`).
 */
export function useResource<T>(
  load: () => Promise<T>,
  key: string
): Resource<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [token, setToken] = useState(0);

  const signature = `${key}::${token}`;
  const loadRef = useRef<Loader<T>>(load);
  loadRef.current = load;

  const reload = useCallback(() => {
    setToken((current) => current + 1);
  }, []);

  const mutate = useCallback((updater: (current: T | null) => T | null) => {
    setData((current) => updater(current));
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    loadRef
      .current(signature)
      .then((result) => {
        if (!active) return;
        setData(result);
        setLoading(false);
      })
      .catch((cause: unknown) => {
        if (!active) return;
        setError(errorMessage(cause));
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [signature]);

  return { data, loading, error, reload, mutate };
}
