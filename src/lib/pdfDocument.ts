import type { PDFDocumentLoadingTask } from 'pdfjs-dist';

type PdfJs = typeof import('pdfjs-dist');

let pdfjs: Promise<PdfJs> | null = null;

function loadPdfJs() {
  pdfjs ??= import('pdfjs-dist').then(module => {
    if (!module.GlobalWorkerOptions.workerPort) {
      module.GlobalWorkerOptions.workerPort = new Worker(
        new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url),
        { type: 'module' }
      );
    }
    return module;
  });
  return pdfjs;
}

/**
 * Opens a stored rule book. Only the byte ranges needed for the pages on
 * screen are fetched, so large books open quickly.
 */
export async function openRulePdf(
  gameId: string,
  pdfId: string,
  token: string
): Promise<PDFDocumentLoadingTask> {
  const module = await loadPdfJs();
  return module.getDocument({
    url: `/api/games/${gameId}/pdfs/${pdfId}`,
    httpHeaders: { Authorization: `Bearer ${token}` },
    disableAutoFetch: true,
    disableStream: true,
    rangeChunkSize: 256 * 1024,
  });
}
