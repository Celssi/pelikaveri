/**
 * A chat history as the models see it. `kind` marks the "Uusi kysymys"
 * divider, which starts a fresh conversation; it defaults to a plain turn,
 * so older messages without the field keep working.
 */
export type HistoryTurn = {
  speaker: 'user' | 'assistant';
  text: string;
  kind?: 'message' | 'divider';
};

const HISTORY_LIMIT = 12;

/**
 * The turns to send for a question: everything after the newest divider,
 * at most the last `limit` turns. Dividers are never sent themselves.
 */
export function historyForModel(
  history: HistoryTurn[],
  limit: number = HISTORY_LIMIT
) {
  let after = -1;
  for (let index = 0; index < history.length; index += 1) {
    if (history[index].kind === 'divider') after = index;
  }
  return history.slice(after + 1).slice(-limit);
}
