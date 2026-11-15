import Anthropic from '@anthropic-ai/sdk';
import type { ScoredChunk } from '@/lib/retrieve';

const SYSTEM = `Olet Pelikaveri. Vastaat lautapelin sääntökysymyksiin suomeksi, selkeästi ja käytännöllisesti.
Käytä vain annettuja sääntöotteita ja aiempaa keskustelua. Jos otteet eivät kata kysymystä, sano se suoraan.
Mainitse sääntökirja ja sivu, kun viittaat sääntöön, muodossa Perussäännöt s. 12.
Älä keksi sääntöjä. Älä käytä ajatusviivaa tai en-viivaa.`;

export function claudeConfigured() {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

export async function answerRulesQuestion(input: {
  gameName: string;
  history: { speaker: 'user' | 'assistant'; text: string }[];
  question: string;
  excerpts: ScoredChunk[];
}) {
  const client = new Anthropic();
  const excerpts = input.excerpts
    .map(
      chunk =>
        `[${chunk.source || 'Säännöt'} s. ${chunk.page}]\n${chunk.text.slice(0, 1600)}`
    )
    .join('\n\n');
  const history = input.history.slice(-12).map(message => ({
    role: message.speaker,
    content: message.text.slice(0, 2000),
  }));
  const response = await client.messages.create({
    model: process.env.CLAUDE_CHAT_MODEL || 'claude-opus-5-5',
    max_tokens: 1800,
    system: SYSTEM,
    messages: [
      ...history,
      {
        role: 'user',
        content: `Peli: ${input.gameName}\n\nSääntöotteet:\n${excerpts || '(ei osumia)'}\n\nKysymys:\n${input.question}`,
      },
    ],
  });
  const text = response.content
    .filter(block => block.type === 'text')
    .map(block => block.text)
    .join('\n')
    .trim();
  return text || 'En saanut vastausta sääntöotteista.';
}
