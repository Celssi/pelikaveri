import 'server-only';
import { FieldValue } from 'firebase-admin/firestore';
import { getDocumentProxy } from 'unpdf';
import { chunksToKeep, nextCursor } from '@/lib/chunkPlan';
import {
  claimIngest,
  clearStagedPages,
  getGame,
  listChunks,
  listPdfs,
  listStagedPages,
  releaseIngest,
  replaceChunks,
  stagePages,
  updateGame,
  updatePdf,
  type GameRecord,
  type IngestState,
  type NewChunk,
} from '@/lib/games';
import { pageText, readOnePage } from '@/lib/pageOcr';
import { mergePageText } from '@/lib/pageText';
import { chunkPages } from '@/lib/pdf';
import { downloadPdf } from '@/lib/storage';

/** Work done in one request, well inside the Cloud Run request timeout. */
const STEP_BUDGET_MS = 120_000;
/** A step that dies keeps its lease this long before another may continue. */
const LEASE_MS = STEP_BUDGET_MS + 90_000;
const SAVE_EVERY = 8;

export type IngestProgress = {
  status: GameRecord['status'];
  done: boolean;
  busy: boolean;
  pagesDone: number;
  pagesTotal: number;
};

// The last downloaded book stays in memory, so the next step on the same
// instance does not fetch a large PDF again.
let cachedBook: { path: string; buffer: Buffer } | null = null;

async function loadBook(path: string) {
  if (cachedBook?.path !== path) {
    cachedBook = null;
    cachedBook = { path, buffer: await downloadPdf(path) };
  }
  return cachedBook.buffer;
}

// Some books paint every page over a background picture of 20 megapixels.
// Decoding those for each page used up all memory, and they hold no rules,
// so pictures this large are skipped. Smaller pictures are still read.
const MAX_IMAGE_PIXELS = 10_000_000;

async function openBook(path: string) {
  const buffer = await loadBook(path);
  return getDocumentProxy(new Uint8Array(buffer), {
    maxImageSize: MAX_IMAGE_PIXELS,
    verbosity: 0,
  });
}

function progress(
  status: GameRecord['status'],
  ingest: IngestState | null,
  extra: Partial<IngestProgress> = {}
): IngestProgress {
  return {
    status,
    done: status !== 'processing',
    busy: false,
    pagesDone: ingest?.pagesDone ?? 0,
    pagesTotal: ingest?.pagesTotal ?? 0,
    ...extra,
  };
}

/**
 * Starts reading rule books. `new` reads only books that are not ready yet,
 * `all` reads every book again. The pages are read later in steps.
 */
export async function startIngest(
  gameId: string,
  mode: 'new' | 'all'
): Promise<IngestProgress> {
  const pdfs = await listPdfs(gameId);
  if (pdfs.length === 0) {
    await replaceChunks(gameId, []);
    await updateGame(gameId, {
      status: 'uploading',
      pageCount: 0,
      chunkCount: 0,
      error: null,
      ingest: FieldValue.delete(),
    });
    return progress('uploading', null);
  }

  const targets =
    mode === 'all' ? pdfs : pdfs.filter(pdf => pdf.status !== 'ready');
  // One book at a time, so several large books are not in memory at once.
  const opened: ({ id: string; pages: number } | null)[] = [];
  for (const pdf of targets) {
    try {
      // One book at a time: this PDF is destroyed before the next one is opened.
      // react-doctor-disable-next-line react-doctor/async-await-in-loop
      const book = await openBook(pdf.gcsPath);
      const pages = book.numPages;
      await book.loadingTask.destroy();
      await updatePdf(gameId, pdf.id, { status: 'processing', error: null });
      opened.push({ id: pdf.id, pages });
    } catch {
      await updatePdf(gameId, pdf.id, {
        status: 'error',
        error: 'Sääntökirjaa ei voitu avata.',
      });
      opened.push(null);
    }
  }
  const readable = opened.filter(item => item !== null);
  const pageCounts = Object.fromEntries(
    readable.map(item => [item.id, item.pages])
  );

  await clearStagedPages(gameId);
  const ingest: IngestState = {
    mode,
    pdfIds: readable.map(item => item.id),
    pageCounts,
    pdfIndex: 0,
    nextPage: 1,
    pagesDone: 0,
    pagesTotal: Object.values(pageCounts).reduce((sum, n) => sum + n, 0),
    leaseUntil: 0,
    startedAt: Date.now(),
  };
  await updateGame(gameId, { status: 'processing', error: null, ingest });
  if (readable.length === 0) return finishIngest(gameId, ingest);
  return progress('processing', ingest);
}

async function readPage(
  book: Awaited<ReturnType<typeof getDocumentProxy>>,
  page: number
) {
  const text = await pageText(book, page).catch(() => '');
  const extra = await readOnePage(book, page, text).catch(() => '');
  return mergePageText(text, extra);
}

/**
 * Reads the next pages for about two minutes and saves them. The app calls
 * this again until the reading is done, so no single request runs long.
 */
export async function stepIngest(gameId: string): Promise<IngestProgress> {
  const claimed = await claimIngest(gameId, LEASE_MS);
  if (!claimed) {
    const game = await getGame(gameId);
    if (!game) return progress('error', null);
    return progress(game.status, game.ingest, {
      busy: game.status === 'processing',
    });
  }

  const ingest = { ...claimed };
  try {
    return await readPages(gameId, ingest);
  } catch (error) {
    // Let the next step continue from the last saved page right away.
    await releaseIngest(gameId).catch(() => undefined);
    throw error;
  }
}

async function readPages(
  gameId: string,
  ingest: IngestState
): Promise<IngestProgress> {
  const deadline = Date.now() + STEP_BUDGET_MS;
  while (ingest.pdfIndex < ingest.pdfIds.length && Date.now() < deadline) {
    const pdfId = ingest.pdfIds[ingest.pdfIndex];
    const pages = ingest.pageCounts[pdfId] ?? 0;
    const pdf = (await listPdfs(gameId)).find(item => item.id === pdfId);
    if (!pdf || pages === 0) {
      Object.assign(ingest, nextCursor(ingest, 0));
      continue;
    }
    const book = await openBook(pdf.gcsPath);
    let batch: { page: number; text: string }[] = [];
    const save = async () => {
      await stagePages(gameId, pdfId, batch);
      batch = [];
      await updateGame(gameId, {
        ingest: { ...ingest, leaseUntil: Date.now() + LEASE_MS },
      });
    };
    while (ingest.pdfIndex < ingest.pdfIds.length && Date.now() < deadline) {
      const page = ingest.nextPage;
      batch.push({ page, text: await readPage(book, page) });
      // Drops the decoded pictures and fonts of the page just read.
      await book.cleanup();
      ingest.pagesDone += 1;
      const next = nextCursor(ingest, pages);
      const finished = next.pdfIndex !== ingest.pdfIndex;
      Object.assign(ingest, next);
      if (batch.length >= SAVE_EVERY || finished) await save();
      if (finished) break;
    }
    if (batch.length > 0) await save();
    await book.loadingTask.destroy();
  }

  if (ingest.pdfIndex >= ingest.pdfIds.length) {
    return finishIngest(gameId, ingest);
  }
  await updateGame(gameId, { ingest: { ...ingest, leaseUntil: 0 } });
  return progress('processing', ingest);
}

async function finishIngest(
  gameId: string,
  ingest: IngestState
): Promise<IngestProgress> {
  const [pdfs, staged, existing] = await Promise.all([
    listPdfs(gameId),
    listStagedPages(gameId),
    listChunks(gameId),
  ]);
  const pagesByBook = new Map<string, string[]>();
  for (const item of staged) {
    const pages = pagesByBook.get(item.pdfId) ?? [];
    pages[item.page - 1] = item.text;
    pagesByBook.set(item.pdfId, pages);
  }
  const reading = new Set(ingest.pdfIds);
  const replaced = pdfs.filter(pdf => reading.has(pdf.id));
  const books = replaced.map(pdf => {
    const pages = pagesByBook.get(pdf.id) ?? [];
    const parts = chunkPages(Array.from(pages, text => text ?? ''));
    return {
      pdf,
      chunks: parts.map(part => ({ ...part, source: pdf.name, pdfId: pdf.id })),
    };
  });
  await Promise.all(
    books.map(({ pdf, chunks }) =>
      updatePdf(gameId, pdf.id, {
        status: chunks.length > 0 ? 'ready' : 'error',
        pageCount: ingest.pageCounts[pdf.id] ?? 0,
        error:
          chunks.length > 0
            ? null
            : 'Kirjasta ei löytynyt tekstiä eikä kuvista sääntöjä.',
      })
    )
  );
  const fresh: NewChunk[] = books.flatMap(book => book.chunks);
  const kept = chunksToKeep(existing, replaced, ingest.mode === 'all');
  const chunks = [...kept.map(({ id: _id, ...chunk }) => chunk), ...fresh];
  await replaceChunks(gameId, chunks);
  await clearStagedPages(gameId);
  return settleGame(gameId, chunks.length);
}

/** Sets the game's totals and status from its books and chunks. */
export async function settleGame(
  gameId: string,
  chunkCount: number
): Promise<IngestProgress> {
  const pdfs = await listPdfs(gameId);
  const ready = pdfs.filter(pdf => pdf.status === 'ready');
  const failed = pdfs.filter(pdf => pdf.status === 'error');
  const pageCount = ready.reduce((sum, pdf) => sum + pdf.pageCount, 0);
  let status: GameRecord['status'] = 'ready';
  let error: string | null = null;
  if (pdfs.length === 0) {
    status = 'uploading';
  } else if (chunkCount === 0) {
    status = 'error';
    error = 'Yhdestäkään kirjasta ei löytynyt tekstiä eikä kuvista sääntöjä.';
  } else if (failed.length > 0) {
    error = `Näitä kirjoja ei luettu: ${failed.map(pdf => pdf.name).join(', ')}`;
  }
  await updateGame(gameId, {
    status,
    error,
    pageCount,
    chunkCount,
    ingest: FieldValue.delete(),
  });
  return progress(status, null);
}

/**
 * A reading that was cut off before steps existed leaves the game in
 * "processing" with nothing to continue. Puts such a game back in use.
 */
export async function recoverStuckGame(game: GameRecord) {
  if (game.status !== 'processing' || game.ingest) return game;
  const pdfs = await listPdfs(game.id);
  await Promise.all(
    pdfs
      .filter(pdf => pdf.status === 'processing')
      .map(pdf =>
        updatePdf(game.id, pdf.id, {
          status: 'error',
          error: 'Lukeminen keskeytyi. Käsittele kirjat uudelleen.',
        })
      )
  );
  await settleGame(game.id, game.chunkCount);
  return (await getGame(game.id)) ?? game;
}

/** Removes one book's chunks without reading the other books again. */
export async function dropBookChunks(
  gameId: string,
  pdf: { id: string; name: string }
) {
  const kept = chunksToKeep(await listChunks(gameId), [pdf], false);
  await replaceChunks(
    gameId,
    kept.map(({ id: _id, ...chunk }) => chunk)
  );
  return settleGame(gameId, kept.length);
}
