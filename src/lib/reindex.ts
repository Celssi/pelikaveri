import 'server-only';
import { listPdfs, replaceChunks, updateGame, updatePdf } from '@/lib/games';
import { readPdfPages } from '@/lib/pageOcr';
import { chunkPages, pagesFromPdf } from '@/lib/pdf';
import { downloadPdf } from '@/lib/storage';

export async function reindexGame(gameId: string) {
  const pdfs = await listPdfs(gameId);
  if (pdfs.length === 0) {
    await replaceChunks(gameId, []);
    await updateGame(gameId, {
      status: 'uploading',
      pageCount: 0,
      chunkCount: 0,
      error: null,
    });
    return { status: 'uploading' as const, pageCount: 0, chunkCount: 0 };
  }

  await updateGame(gameId, { status: 'processing', error: null });
  const results = await Promise.all(
    pdfs.map(async pdf => {
      try {
        const buffer = await downloadPdf(pdf.gcsPath);
        const pages = await readPdfPages(buffer, await pagesFromPdf(buffer));
        const parts = chunkPages(pages).map(chunk => ({
          ...chunk,
          source: pdf.name,
        }));
        if (parts.length === 0) {
          await updatePdf(gameId, pdf.id, {
            status: 'error',
            pageCount: pages.length,
            error: 'Kirjasta ei löytynyt tekstiä eikä kuvista sääntöjä.',
          });
          return { parts: [], pageCount: 0, failure: pdf.name };
        }
        await updatePdf(gameId, pdf.id, {
          status: 'ready',
          pageCount: pages.length,
          error: null,
        });
        return { parts, pageCount: pages.length, failure: null };
      } catch {
        await updatePdf(gameId, pdf.id, {
          status: 'error',
          error: 'Sääntökirjan luku epäonnistui.',
        });
        return { parts: [], pageCount: 0, failure: pdf.name };
      }
    })
  );
  const chunks = results.flatMap(result => result.parts);
  const pageCount = results.reduce((sum, result) => sum + result.pageCount, 0);
  const failures = results.flatMap(result =>
    result.failure ? [result.failure] : []
  );

  if (chunks.length === 0) {
    await replaceChunks(gameId, []);
    await updateGame(gameId, {
      status: 'error',
      pageCount: 0,
      chunkCount: 0,
      error: 'Yhdestäkään kirjasta ei löytynyt tekstiä eikä kuvista sääntöjä.',
    });
    return { status: 'error' as const, pageCount: 0, chunkCount: 0 };
  }

  await replaceChunks(gameId, chunks);
  const error =
    failures.length > 0
      ? `Näitä kirjoja ei luettu: ${failures.join(', ')}`
      : null;
  await updateGame(gameId, {
    status: 'ready',
    pageCount,
    chunkCount: chunks.length,
    error,
  });
  return { status: 'ready' as const, pageCount, chunkCount: chunks.length };
}
