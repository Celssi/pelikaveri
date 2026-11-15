export type SourceLink = { pdfId: string; page: number };

/**
 * Turns a source label such as "Perussäännöt s. 12" back into the rule book
 * and page it points to. Returns null when the book is not found.
 */
export function resolveSource(
  source: string,
  pdfs: { id: string; name: string }[]
): SourceLink | null {
  const match = /^(.*)\s+s\.\s*(\d+)$/.exec(source.trim());
  if (!match) return null;
  const name = match[1].trim();
  const page = Number(match[2]);
  const pdf =
    pdfs.find(item => item.name === name) ??
    (pdfs.length === 1 && name === 'Säännöt' ? pdfs[0] : undefined);
  return pdf && page > 0 ? { pdfId: pdf.id, page } : null;
}
