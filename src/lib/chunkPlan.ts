type Chunk = { pdfId: string; source: string };

/**
 * Picks the stored chunks that stay when some books are read again or
 * removed. Older chunks without a book id are matched by the book name.
 */
export function chunksToKeep<T extends Chunk>(
  existing: T[],
  replaced: { id: string; name: string }[],
  all: boolean
): T[] {
  if (all) return [];
  const ids = new Set(replaced.map(pdf => pdf.id));
  const names = new Set(replaced.map(pdf => pdf.name));
  return existing.filter(chunk =>
    chunk.pdfId ? !ids.has(chunk.pdfId) : !names.has(chunk.source)
  );
}

/** Pages are read in order: book by book, page by page. */
export function nextCursor(
  cursor: { pdfIndex: number; nextPage: number },
  pageCount: number
) {
  return cursor.nextPage >= pageCount
    ? { pdfIndex: cursor.pdfIndex + 1, nextPage: 1 }
    : { pdfIndex: cursor.pdfIndex, nextPage: cursor.nextPage + 1 };
}
