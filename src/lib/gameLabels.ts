export type Game = {
  id: string;
  name: string;
  status: string;
  error: string | null;
  pageCount: number;
  progress?: ReadingProgress | null;
  iconVersion?: number | null;
};

export type ReadingProgress = { pagesDone: number; pagesTotal: number };

/** "120 / 340 sivua" while rule books are being read. */
export function progressLabel(progress?: ReadingProgress | null) {
  if (!progress || progress.pagesTotal <= 0) return null;
  return `${progress.pagesDone} / ${progress.pagesTotal} sivua`;
}

export function bookCountLabel(count: number) {
  return count === 1 ? '1 sääntökirja' : `${count} sääntökirjaa`;
}

const SUBTITLE: Record<string, string> = {
  processing: 'Sääntökirjoja luetaan',
  error: 'Sääntökirjojen luku epäonnistui',
};

export function gameSubtitle(game: Game | null, bookCount: number) {
  if (!game) return undefined;
  if (game.status === 'ready') {
    return `${bookCountLabel(bookCount)} · ${game.pageCount} sivua`;
  }
  const reading = progressLabel(game.progress);
  if (game.status === 'processing' && reading) {
    return `Luetaan sääntökirjoja, ${reading}`;
  }
  return SUBTITLE[game.status] ?? 'Ei luettuja sääntökirjoja';
}
