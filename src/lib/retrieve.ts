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

export function tokens(value: string): string[] {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(token => token.length > 2 && !STOP.has(token));
}

export function searchChunks(
  question: string,
  chunks: { page: number; source?: string; text: string }[],
  limit = 8
): ScoredChunk[] {
  const query = tokens(question);
  if (query.length === 0 || chunks.length === 0) return [];
  const scored = chunks
    .map(chunk => {
      const haystack = tokens(chunk.text);
      const counts = new Map<string, number>();
      haystack.forEach(token =>
        counts.set(token, (counts.get(token) ?? 0) + 1)
      );
      let score = 0;
      query.forEach(token => {
        const hits = counts.get(token) ?? 0;
        if (hits > 0) score += 2 + Math.min(hits, 4);
      });
      return {
        page: chunk.page,
        source: chunk.source ?? '',
        text: chunk.text,
        score,
      };
    })
    .filter(chunk => chunk.score > 0)
    .sort((a, b) => b.score - a.score || a.page - b.page);
  const picked: ScoredChunk[] = [];
  const seen = new Set<string>();
  for (const chunk of scored) {
    const key = `${chunk.source}:${chunk.page}:${chunk.text.slice(0, 80)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    picked.push(chunk);
    if (picked.length >= limit) break;
  }
  return picked;
}
