/**
 * Turns stored rule chunks back into whole pages, so Gemini can read the full
 * rule books instead of search excerpts, and finds the pages an answer cites.
 */

type Chunk = { page: number; source: string; text: string; pdfId?: string };

type Book = {
  id: string;
  name: string;
  role: 'base' | 'expansion';
  active: boolean;
};

/**
 * Splits chunks into base rules and the expansions in use; switched-off
 * expansions are left out. Older chunks are matched to books by name, and a
 * chunk whose book is unknown counts as base rules.
 */
export function splitByRole<T extends Chunk>(chunks: T[], books: Book[]) {
  const byId = new Map(books.map(book => [book.id, book]));
  const byName = new Map(books.map(book => [book.name, book]));
  const base: T[] = [];
  const expansions: T[] = [];
  for (const chunk of chunks) {
    const book = chunk.pdfId ? byId.get(chunk.pdfId) : byName.get(chunk.source);
    if (book?.role !== 'expansion') base.push(chunk);
    else if (book.active) expansions.push(chunk);
  }
  return { base, expansions };
}

export type BookPage = { source: string; page: number; text: string };

/**
 * Rule text up to this size goes to Gemini in full. Rule books run about 2.7
 * characters a token, so this is roughly 100 000 tokens: a first question
 * costs well under a dollar. Larger collections use search instead.
 */
export const FULL_BOOK_CHARS = 270_000;

/** Joins two chunks that repeat the end of the first at the start of the next. */
function joinOverlap(first: string, next: string) {
  const probe = next.slice(0, 60);
  const at = probe ? first.lastIndexOf(probe) : -1;
  if (at >= 0 && at >= first.length - 400) return first.slice(0, at) + next;
  return `${first}\n${next}`;
}

/** Chunks come in stored order: book by book, page by page. */
export function pagesFromChunks(chunks: Chunk[]): BookPage[] {
  const pages: BookPage[] = [];
  for (const chunk of chunks) {
    const last = pages[pages.length - 1];
    if (last && last.source === chunk.source && last.page === chunk.page) {
      last.text = joinOverlap(last.text, chunk.text);
    } else {
      pages.push({ source: chunk.source, page: chunk.page, text: chunk.text });
    }
  }
  return pages;
}

function escapeXml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Writes all books as one text with page tags. A page that repeats one
 * already included, like a guide reprinted in a compilation, is left out.
 */
export function buildLibrary(pages: BookPage[], seen = new Set<string>()) {
  const books = new Map<string, string[]>();
  for (const page of pages) {
    const key = page.text.toLowerCase().replace(/\s+/g, ' ').trim();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    const source = page.source || 'Säännöt';
    const list = books.get(source) ?? [];
    list.push(`<page number="${page.page}">\n${page.text}\n</page>`);
    books.set(source, list);
  }
  const text = [...books]
    .map(
      ([name, list]) =>
        `<book name="${escapeXml(name)}">\n${list.join('\n')}\n</book>`
    )
    .join('\n\n');
  return { text, books: [...books.keys()] };
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** One page, or a list such as "s. 5, s. 13 ja s. 21". */
const PAGE_LIST = String.raw`s\.\s*\d+(?:\s*(?:,|ja|and|&)\s*(?:s\.\s*)?\d+)*`;

/** Finds "Book name s. 12" citations in an answer, for the source links. */
export function citedSources(answer: string, books: string[]) {
  const found: { source: string; page: number; at: number }[] = [];
  for (const book of books) {
    const pattern = new RegExp(
      `${escapeRegExp(book)}\\s*,?\\s*(${PAGE_LIST})`,
      'giu'
    );
    for (const match of answer.matchAll(pattern)) {
      for (const number of match[1].matchAll(/\d+/g)) {
        found.push({
          source: book,
          page: Number(number[0]),
          at: match.index + (number.index ?? 0),
        });
      }
    }
  }
  found.sort((a, b) => a.at - b.at);
  const sources = [
    ...new Set(found.map(item => `${item.source} s. ${item.page}`)),
  ];
  const pages = [...new Set(found.map(item => item.page))];
  return { sources, pages };
}
