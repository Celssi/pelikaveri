'use client';

import type { User } from 'firebase/auth';
import type { PDFDocumentLoadingTask, PDFDocumentProxy } from 'pdfjs-dist';
import { useEffect, useState } from 'react';
import { openRulePdf } from '@/lib/pdfDocument';

type Loaded = { doc: PDFDocumentProxy; ratio: number };

/** Opens a rule book for the reader and closes it when the reader leaves. */
export function usePdfDocument(
  user: User | null,
  gameId: string,
  pdfId: string
) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    let active = true;
    let task: PDFDocumentLoadingTask | null = null;
    user
      .getIdToken()
      .then(token => openRulePdf(gameId, pdfId, token))
      .then(async opened => {
        task = opened;
        if (!active) {
          void opened.destroy();
          return;
        }
        const doc = await opened.promise;
        const first = await doc.getPage(1);
        const view = first.getViewport({ scale: 1 });
        if (active) setLoaded({ doc, ratio: view.height / view.width });
      })
      .catch((err: unknown) => {
        if (!active) return;
        console.error('Sääntökirjan avaaminen epäonnistui', err);
        setError('Sääntökirjan avaaminen epäonnistui.');
      });
    return () => {
      active = false;
      void (task as PDFDocumentLoadingTask | null)?.destroy();
    };
  }, [user, gameId, pdfId]);

  return { ...loaded, error };
}
