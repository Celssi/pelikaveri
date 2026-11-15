const CHUNK_CHARS = 1800;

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
