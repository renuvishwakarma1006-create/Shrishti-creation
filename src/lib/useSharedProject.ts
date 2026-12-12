import { useCallback, useEffect, useState } from 'react';
import { catalogService, isValidShareToken } from '@/lib/catalogService';
import { findProjectByToken, useCatalog } from '@/lib/store';
import type { DesignProject } from '@/lib/types';

/**
 * Resolves a customer's saved design from its share token for the preview and enquiry routes.
 *
 * 1. A design already in memory (just saved in this tab) is used immediately — no request.
 * 2. Otherwise it is fetched by token from Supabase (or this browser's local copy in sample mode)
 *    and added to the in-memory catalogue, so the page keeps working after a refresh and when the
 *    link is opened on another device.
 */
export type SharedProjectState =
  | { status: 'loading' }
  | { status: 'ready'; project: DesignProject }
  | { status: 'invalid' }
  | { status: 'not-found' }
  | { status: 'error'; message: string };

type FetchResult = { token: string; attempt: number; state: SharedProjectState };

export function useSharedProject(token: string): SharedProjectState & { retry: () => void } {
  const { database, rememberProject } = useCatalog();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<FetchResult | null>(null);

  const valid = isValidShareToken(token);
  const inMemory = valid ? findProjectByToken(database, token) : undefined;
  const needsFetch = valid && !inMemory;

  useEffect(() => {
    if (!needsFetch) return;
    let active = true;
    catalogService
      .fetchProjectByToken(token)
      .then((project) => {
        if (!active) return;
        if (project) {
          rememberProject(project);
          setResult({ token, attempt, state: { status: 'ready', project } });
        } else {
          setResult({ token, attempt, state: { status: 'not-found' } });
        }
      })
      .catch((error: unknown) => {
        if (!active) return;
        setResult({
          token,
          attempt,
          state: { status: 'error', message: error instanceof Error ? error.message : 'The design could not be loaded.' },
        });
      });
    return () => {
      active = false;
    };
  }, [needsFetch, token, attempt, rememberProject]);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  if (!valid) return { status: 'invalid', retry };
  if (inMemory) return { status: 'ready', project: inMemory, retry };
  if (result && result.token === token && result.attempt === attempt) return { ...result.state, retry };
  return { status: 'loading', retry };
}
