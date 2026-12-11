/**
 * The text a question about an open rule book page starts with. The player
 * finishes the sentence and sends it, so the question is never sent for them.
 */
export function askFromPage(title: string, page: number): string {
  const book = title.trim();
  const number = Math.trunc(page);
  if (!book || !Number.isFinite(number) || number < 1) return '';
  return `Mitä sivulla ${number} kirjassa ${book} tarkoittaa: `;
}
