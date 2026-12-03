'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, apiFetch } from './api';

export interface AsyncState<T> {
  data: T | null;
  error: string | null;
  loading: boolean;
  reload: () => void;
  setData: (value: T | null) => void;
}

/**
 * Récupère une ressource de l'API et expose un état prêt à afficher.
 * `path === null` désactive la requête (utile pour les identifiants absents).
 */
export function useApi<T>(path: string | null): AsyncState<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(Boolean(path));
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((value) => value + 1), []);

  useEffect(() => {
    if (!path) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    apiFetch<T>(path)
      .then((result) => {
        if (!cancelled) {
          setData(result);
        }
      })
      .catch((caught) => {
        if (!cancelled) {
          setError(
            caught instanceof ApiError
              ? caught.message
              : caught instanceof Error
                ? caught.message
                : 'Erreur inconnue',
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [path, version]);

  return { data, error, loading, reload, setData };
}

/** Petite aide pour les formulaires : état de soumission + message. */
export function useMutation() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const run = useCallback(
    async <T>(
      action: () => Promise<T>,
      successMessage?: string,
    ): Promise<T | null> => {
      setPending(true);
      setError(null);
      setSuccess(null);
      try {
        const result = await action();
        if (mounted.current) {
          setSuccess(successMessage ?? 'Opération réussie');
        }
        return result;
      } catch (caught) {
        if (mounted.current) {
          setError(
            caught instanceof ApiError
              ? caught.message
              : caught instanceof Error
                ? caught.message
                : 'Erreur inconnue',
          );
        }
        return null;
      } finally {
        if (mounted.current) {
          setPending(false);
        }
      }
    },
    [],
  );

  return { pending, error, success, run, setError, setSuccess };
}
