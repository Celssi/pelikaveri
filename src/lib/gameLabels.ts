export type Game = {
  id: string;
  name: string;
  status: string;
  error: string | null;
  pageCount: number;
};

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
  return SUBTITLE[game.status] ?? 'Ei luettuja sääntökirjoja';
}
