export type ChatExportMessage = {
  speaker: 'user' | 'assistant';
  text: string;
  pages: number[];
  sources?: string[];
};

function sourceList(message: ChatExportMessage) {
  if (message.sources && message.sources.length > 0) return message.sources;
  return message.pages.map(page => `s. ${page}`);
}

/** Turns a game chat into Markdown the player can save or share. */
export function chatMarkdown(gameName: string, messages: ChatExportMessage[]) {
  const lines = [`# ${gameName}`, ''];
  for (const message of messages) {
    if (message.speaker === 'user') {
      lines.push('## Kysymys', '', message.text, '');
      continue;
    }
    lines.push('## Vastaus', '', message.text, '');
    const sources = sourceList(message);
    if (sources.length > 0) {
      lines.push(`Lähteet: ${sources.join(', ')}`, '');
    }
  }
  return `${lines.join('\n').trim()}\n`;
}

export function chatFileName(gameName: string) {
  const slug = gameName
    .replace(/[\\/:*?"<>|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return `${slug || 'keskustelu'}.md`;
}

export function downloadText(filename: string, text: string) {
  const blob = new Blob([text], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
