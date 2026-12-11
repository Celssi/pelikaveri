/**
 * Carries a question started from an open rule book page over to the game
 * page, which owns the chat field. The reader is a separate page, so the two
 * meet through the session's storage. Only the sentence the player will edit
 * travels here, never a page image or the rule book itself.
 */
const DRAFT_KEY = 'pelikaveri-ask';

/** Leaves a draft for the chat field. False when storage is blocked. */
export function saveAskDraft(draft: string): boolean {
  try {
    sessionStorage.setItem(DRAFT_KEY, draft);
    return true;
  } catch {
    // Private mode can block sessionStorage. Nothing to hand over.
    return false;
  }
}

/** Reads a draft once and clears it, so it fills the field only one time. */
export function takeAskDraft(): string | null {
  try {
    const draft = sessionStorage.getItem(DRAFT_KEY);
    if (draft === null) return null;
    sessionStorage.removeItem(DRAFT_KEY);
    return draft;
  } catch {
    return null;
  }
}
