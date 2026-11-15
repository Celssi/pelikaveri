import { api } from '@/lib/api';
import type { ReadingProgress } from '@/lib/gameLabels';

type StepResult = ReadingProgress & { done: boolean; busy: boolean };

const wait = (ms: number) =>
  new Promise(resolve => window.setTimeout(resolve, ms));

/** Starts reading rule books: only new books, or every book again. */
export function startReading(gameId: string, mode: 'new' | 'all') {
  return api<StepResult>(`/api/games/${gameId}/ingest`, {
    method: 'POST',
    body: JSON.stringify({ mode }),
  });
}

/**
 * Keeps a reading going, one short server step at a time, until it is done
 * or `isActive` turns false. A failed step is retried after a pause.
 */
export async function continueReading(
  gameId: string,
  isActive: () => boolean,
  onProgress: (progress: ReadingProgress) => void
) {
  let failures = 0;
  while (isActive()) {
    try {
      const step = await api<StepResult>(`/api/games/${gameId}/ingest/step`, {
        method: 'POST',
      });
      failures = 0;
      onProgress(step);
      if (step.done) return;
      if (step.busy) await wait(5000);
    } catch (error) {
      failures += 1;
      if (failures >= 5) throw error;
      await wait(5000);
    }
  }
}
