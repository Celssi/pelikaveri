const CHUNK_CHARS = 1800;
/** Lines repeated at the start of the next chunk, so context carries over. */
const OVERLAP_CHARS = 200;

/** Splits a line that is longer than a chunk at word boundaries. */
function splitLongLine(line: string) {
  if (line.length <= CHUNK_CHARS) return [line];
  const parts: string[] = [];
  let rest = line;
  while (rest.length > CHUNK_CHARS) {
    const cut = rest.lastIndexOf(' ', CHUNK_CHARS);
    const at = cut > CHUNK_CHARS / 2 ? cut : CHUNK_CHARS;
    parts.push(rest.slice(0, at).trim());
    rest = rest.slice(at).trim();
  }
  if (rest) parts.push(rest);
  return parts;
}

/**
 * Packs a page's lines into chunks of about 1800 characters, so a rule is
 * cut between lines rather than in the middle of a sentence. Each chunk
 * starts with the last lines of the one before it.
 */
function chunkPage(text: string) {
  const lines = text.split('\n').flatMap(splitLongLine).filter(Boolean);
  const chunks: string[] = [];
  let current: string[] = [];
  let size = 0;
  for (const line of lines) {
    if (current.length > 0 && size + line.length + 1 > CHUNK_CHARS) {
      chunks.push(current.join('\n'));
      const carry: string[] = [];
      let carried = 0;
      for (let i = current.length - 1; i >= 0; i--) {
        if (carried + current[i].length > OVERLAP_CHARS) break;
        carry.unshift(current[i]);
        carried += current[i].length + 1;
      }
      current = carry;
      size = carried;
    }
    current.push(line);
    size += line.length + 1;
  }
  if (current.length > 0) chunks.push(current.join('\n'));
  return chunks;
}

export function chunkPages(pages: string[]) {
  const chunks: { page: number; text: string }[] = [];
  pages.forEach((page, index) => {
    const text = page.trim();
    if (!text) return;
    for (const part of chunkPage(text)) {
      chunks.push({ page: index + 1, text: part });
    }
  });
  return chunks;
}
