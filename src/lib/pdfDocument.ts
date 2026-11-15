import type { PDFDocumentLoadingTask } from 'pdfjs-dist';

type PdfJs = typeof import('pdfjs-dist');

const CHUNK = 256 * 1024;

let pdfjs: Promise<PdfJs> | null = null;

function loadPdfJs() {
  pdfjs ??= import('pdfjs-dist').then(module => {
    // A worker URL, not a shared port: each document then gets its own
    // worker, and closing one book cannot break the next one.
    module.GlobalWorkerOptions.workerSrc = new URL(
      'pdfjs-dist/build/pdf.worker.min.mjs',
      import.meta.url
    ).toString();
    return module;
  });
  return pdfjs;
}

async function fetchRange(
  url: string,
  token: string,
  begin: number,
  end: number
) {
  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      Range: `bytes=${begin}-${end - 1}`,
    },
  });
  if (response.status !== 206) {
    throw new Error(`Sääntökirjan haku epäonnistui (${response.status})`);
  }
  const total = Number(response.headers.get('Content-Range')?.split('/')[1]);
  return { data: new Uint8Array(await response.arrayBuffer()), total };
}

/**
 * Opens a stored rule book. Every read is a byte range request, so only the
 * parts needed for the pages on screen are fetched. The server streams its
 * whole-file response without a length, which would otherwise make pdf.js
 * download the entire book.
 */
export async function openRulePdf(
  gameId: string,
  pdfId: string,
  token: string
): Promise<PDFDocumentLoadingTask> {
  const module = await loadPdfJs();
  const url = `/api/games/${gameId}/pdfs/${pdfId}`;
  const first = await fetchRange(url, token, 0, CHUNK);
  if (!Number.isFinite(first.total) || first.total <= 0) {
    throw new Error('Sääntökirjan koko puuttuu');
  }

  class RangeTransport extends module.PDFDataRangeTransport {
    requestDataRange(begin: number, end: number) {
      void fetchRange(url, token, begin, end)
        .then(chunk => this.onDataRange(begin, chunk.data))
        .catch(() => this.abort());
    }
  }

  const range = new RangeTransport(first.total, first.data);
  return module.getDocument({
    range,
    disableAutoFetch: true,
    disableStream: true,
    rangeChunkSize: CHUNK,
  });
}
