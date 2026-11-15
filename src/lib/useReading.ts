'use client';

import { useEffect, useEffectEvent } from 'react';
import type { ReadingProgress } from '@/lib/gameLabels';
import { continueReading } from '@/lib/readingClient';

/**
 * While a game's rule books are being read, keeps the reading going from
 * this page. Leaving the page pauses it, and opening the game again resumes.
 */
export function useReading(
  gameId: string,
  enabled: boolean,
  handlers: {
    onProgress: (progress: ReadingProgress) => void;
    onFinish: () => void;
    onError: (message: string) => void;
  }
) {
  const progress = useEffectEvent(handlers.onProgress);
  const finish = useEffectEvent(handlers.onFinish);
  const fail = useEffectEvent(handlers.onError);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    continueReading(
      gameId,
      () => active,
      value => {
        if (active) progress(value);
      }
    )
      .then(() => {
        if (active) finish();
      })
      .catch((error: unknown) => {
        if (!active) return;
        fail(
          error instanceof Error ? error.message : 'Sääntöjen luku keskeytyi'
        );
      });
    return () => {
      active = false;
    };
  }, [gameId, enabled]);
}
