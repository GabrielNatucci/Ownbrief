import { useCallback, useEffect, useRef, useState } from 'react';
import { errorMessage } from '../api/client';

export interface Resource<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  reload: (options?: { background?: boolean }) => void;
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
  key: string,
  observe?: (data: T) => void
): Resource<T> {
  const [result, setResult] = useState<{
    key: string;
    data: T | null;
    loading: boolean;
    error: string | null;
  }>({ key, data: null, loading: true, error: null });
  const [request, setRequest] = useState({ revision: 0, background: false });
  const revision = useRef(0);

  const signature = `${key}::${request.revision}`;
  const loadRef = useRef<Loader<T>>(load);
  loadRef.current = load;
  const observeRef = useRef(observe);
  observeRef.current = observe;

  const reload = useCallback((options?: { background?: boolean }) => {
    // Invalidate the previous response immediately, even before React runs
    // the next effect. A reload can follow a successful write.
    revision.current += 1;
    setRequest({
      revision: revision.current,
      background: options?.background === true
    });
  }, []);

  const mutate = useCallback((updater: (current: T | null) => T | null) => {
    setResult((current) => ({ ...current, data: updater(current.data) }));
  }, []);

  useEffect(() => {
    let active = true;
    const isCurrent = () => active && revision.current === request.revision;
    setResult((current) => ({
      key,
      data: current.key === key ? current.data : null,
      loading: !request.background || current.key !== key || current.loading,
      error: null
    }));

    loadRef
      .current(signature)
      .then((data) => {
        // Superseded queries cannot replace the result, but can still carry
        // newer per-article revisions than queries that completed first.
        observeRef.current?.(data);
        if (!isCurrent()) return;
        setResult({ key, data, loading: false, error: null });
      })
      .catch((cause: unknown) => {
        if (!isCurrent()) return;
        setResult((current) => ({
          ...current,
          loading: false,
          error: errorMessage(cause)
        }));
      });

    return () => {
      active = false;
    };
  }, [signature, key, request]);

  const current =
    result.key === key ? result : { data: null, loading: true, error: null };
  return {
    data: current.data,
    loading: current.loading,
    error: current.error,
    reload,
    mutate
  };
}
