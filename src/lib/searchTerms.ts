/** Parses Gemini's term list: one term per line, without list markers. */
export function parseSearchTerms(text: string) {
  const terms = text
    .split('\n')
    .map(line => line.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').trim())
    .filter(line => line.length >= 2 && line.length <= 60);
  return [...new Set(terms)].slice(0, 25);
}
