export type ScoredChunk = {
  page: number;
  source: string;
  text: string;
  score: number;
};

const STOP = new Set([
  'miten',
  'mikä',
  'mika',
  'mitä',
  'mita',
  'onko',
  'voidaanko',
  'voiko',
  'kun',
  'jos',
  'ja',
  'tai',
  'the',
  'and',
  'how',
  'what',
  'does',
  'can',
]);

// BM25 settings: how fast repeated words stop adding, and how much long
// chunks are discounted.
const K1 = 1.2;
const B = 0.75;
/** Words at least this long also match their inflected forms. */
const STEM_FROM = 6;

export function tokens(value: string): string[] {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(token => token.length > 2 && !STOP.has(token));
}

/** "vuoro" stays as is, "pelaajan" matches "pelaaja", "pelaajat" and so on. */
function stemOf(token: string) {
  return token.length >= STEM_FROM ? token.slice(0, token.length - 2) : token;
}

function hitsFor(token: string, counts: Map<string, number>) {
  const exact = counts.get(token) ?? 0;
  if (token.length < STEM_FROM) return exact;
  const stem = stemOf(token);
  let hits = 0;
  for (const [word, count] of counts) {
    if (word === token || word.startsWith(stem)) hits += count;
  }
  return hits;
}

/** Same passage in two books, such as a learn-to-play guide in a compilation. */
function passageKey(text: string) {
  return text.toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 160);
}

/**
 * Finds the chunks that best match a question and extra search terms,
 * ranked with BM25 so rare rule words weigh more than common ones.
 */
export function searchChunks(
  question: string,
  chunks: { page: number; source?: string; text: string }[],
  limit = 8,
  terms: string[] = []
): ScoredChunk[] {
  const query = [...new Set(tokens([question, ...terms].join(' ')))];
  if (query.length === 0 || chunks.length === 0) return [];

  const docs = chunks.map(chunk => {
    const words = tokens(chunk.text);
    const counts = new Map<string, number>();
    words.forEach(word => counts.set(word, (counts.get(word) ?? 0) + 1));
    return { chunk, counts, length: words.length };
  });
  const average =
    docs.reduce((sum, doc) => sum + doc.length, 0) / docs.length || 1;
  const hits = docs.map(doc => query.map(token => hitsFor(token, doc.counts)));
  const idf = query.map((_, q) => {
    const containing = hits.filter(row => row[q] > 0).length;
    return Math.log(1 + (docs.length - containing + 0.5) / (containing + 0.5));
  });

  const scored = docs
    .map((doc, d) => {
      let score = 0;
      hits[d].forEach((count, q) => {
        if (count === 0) return;
        const norm = K1 * (1 - B + (B * doc.length) / average);
        score += (idf[q] * (count * (K1 + 1))) / (count + norm);
      });
      return {
        page: doc.chunk.page,
        source: doc.chunk.source ?? '',
        text: doc.chunk.text,
        score,
      };
    })
    .filter(chunk => chunk.score > 0)
    .sort((a, b) => b.score - a.score || a.page - b.page);

  const picked: ScoredChunk[] = [];
  const seen = new Set<string>();
  for (const chunk of scored) {
    const key = passageKey(chunk.text);
    if (seen.has(key)) continue;
    seen.add(key);
    picked.push(chunk);
    if (picked.length >= limit) break;
  }
  return picked;
}
