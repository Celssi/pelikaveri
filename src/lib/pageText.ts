const THIN_PAGE_CHARS = 40;

export function pageNeedsFullImage(text: string) {
  return text.trim().length < THIN_PAGE_CHARS;
}

export function mergePageText(base: string, extra: string) {
  const cleaned = extra
    .replace(/\u2014/g, ', ')
    .replace(/\u2013/g, '-')
    .replace(/\s+\n/g, '\n')
    .trim();
  if (cleaned.length < 12 || /^ei\.?$/i.test(cleaned)) return base.trim();
  const probe = cleaned.slice(0, 48).toLowerCase();
  if (base.toLowerCase().includes(probe)) return base.trim();
  return [base.trim(), cleaned].filter(Boolean).join('\n');
}
