type HistoryTurn = {
  kind?: 'message' | 'divider';
  speaker: 'user' | 'assistant';
  text: string;
};

/**
 * Turns after the last divider, at most 12. The divider itself is not sent
 * to the model. Older messages without kind count as normal turns.
 */
export function historyForModel(messages: HistoryTurn[]) {
  let start = 0;
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    if (messages[i]?.kind === 'divider') {
      start = i + 1;
      break;
    }
  }
  return messages
    .slice(start)
    .filter(message => message.kind !== 'divider')
    .slice(-12)
    .map(message => ({
      speaker: message.speaker,
      text: message.text,
    }));
}
