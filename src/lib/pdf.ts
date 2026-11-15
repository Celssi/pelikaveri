const CHUNK_CHARS = 1800;

export async function pagesFromPdf(buffer: Buffer): Promise<string[]> {
  const { extractText, getDocumentProxy } = await import('unpdf');
  const pdf = await getDocumentProxy(new Uint8Array(buffer));
  const extracted = await extractText(pdf, { mergePages: false });
  const pages = Array.isArray(extracted.text)
    ? extracted.text
    : [extracted.text];
  return pages.map(page => page.replace(/\s+\n/g, '\n').trim());
}

export function chunkPages(pages: string[]) {
  const chunks: { page: number; text: string }[] = [];
  pages.forEach((page, index) => {
    const text = page.trim();
    if (!text) return;
    const pageNumber = index + 1;
    if (text.length <= CHUNK_CHARS) {
      chunks.push({ page: pageNumber, text });
      return;
    }
    for (let start = 0; start < text.length; start += CHUNK_CHARS - 200) {
      const slice = text.slice(start, start + CHUNK_CHARS).trim();
      if (slice) chunks.push({ page: pageNumber, text: slice });
    }
  });
  return chunks;
}
