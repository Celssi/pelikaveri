import Anthropic from '@anthropic-ai/sdk';
import type { ScoredChunk } from '@/lib/retrieve';
import { parseSearchTerms } from '@/lib/searchTerms';
import { historyForModel } from '@/lib/historyForModel';

export { historyForModel } from '@/lib/historyForModel';

const SYSTEM = `Olet Pelikaveri. Vastaat lautapelin sääntökysymyksiin suomeksi, selkeästi ja käytännöllisesti.
Käytä vain annettuja sääntöotteita ja aiempaa keskustelua. Jos otteet eivät kata kysymystä, sano se suoraan.
Mainitse sääntökirja ja sivu, kun viittaat sääntöön, muodossa Perussäännöt s. 12.
Älä keksi sääntöjä. Älä käytä ajatusviivaa tai en-viivaa.`;

const BOOKS_SYSTEM = `Olet Pelikaveri. Vastaat lautapelin sääntökysymyksiin suomeksi, selkeästi ja käytännöllisesti.
Alla on pelin perussääntöjen ja tässä pelissä käytössä olevien lisäosien koko teksti. Jokainen kirja on <book>-tagissa ja jokainen sivu <page number>-tagissa. Isoista lisäosista kysymyksen mukana voi tulla vain otteita.
Lisäosat, joita ei ole annettu, eivät ole tässä pelissä käytössä.
Vastaa vain näiden sääntöjen ja aiemman keskustelun perusteella. Jos säännöt eivät kerro asiaa, sano se suoraan. Älä keksi sääntöjä.
Ota huomioon myös poikkeukset, määritelmät ja tarkennukset muualta kirjoista, jos ne vaikuttavat vastaukseen.
Mainitse kirjan nimi ja sivu aina, kun nojaat sääntöön, täsmälleen muodossa Kirjan nimi s. 12. Käytä kirjan nimenä book-tagin name-arvoa ja sivuna page-tagin numeroa.
Älä käytä ajatusviivaa tai en-viivaa.`;

function conversation(
  history: {
    kind?: 'message' | 'divider';
    speaker: 'user' | 'assistant';
    text: string;
  }[]
) {
  return historyForModel(history).map(message => ({
    role: message.speaker,
    content: message.text.slice(0, 2000),
  }));
}

function answerText(response: Anthropic.Message, fallback: string) {
  if (response.stop_reason === 'refusal') {
    return 'En pysty vastaamaan tähän kysymykseen.';
  }
  const text = response.content
    .filter(block => block.type === 'text')
    .map(block => block.text)
    .join('\n')
    .trim();
  return text || fallback;
}

/**
 * Answers with the game's whole rule books in the prompt. The books are a
 * cached prefix, so later questions within the hour read them cheaply.
 */
export async function answerFromBooks(input: {
  gameName: string;
  /** Base rules, cached on their own so expansion changes keep this cache. */
  library: string;
  /** Expansions in use, sent whole. */
  expansions?: string;
  /** Excerpts from expansions too large to send whole. */
  excerpts?: ScoredChunk[];
  history: { speaker: 'user' | 'assistant'; text: string }[];
  question: string;
}) {
  const client = new Anthropic();
  const system: Anthropic.TextBlockParam[] = [
    { type: 'text', text: BOOKS_SYSTEM },
    {
      type: 'text',
      text: input.library,
      cache_control: { type: 'ephemeral', ttl: '1h' },
    },
  ];
  if (input.expansions) {
    system.push({
      type: 'text',
      text: input.expansions,
      cache_control: { type: 'ephemeral', ttl: '1h' },
    });
  }
  const excerpts = (input.excerpts ?? [])
    .map(chunk => `[${chunk.source} s. ${chunk.page}]\n${chunk.text}`)
    .join('\n\n');
  const response = await client.messages.create({
    model: process.env.CLAUDE_CHAT_MODEL || 'claude-opus-5-5',
    // Thinking shares this limit, so leave room for a full answer.
    max_tokens: 16000,
    system,
    messages: [
      ...conversation(input.history),
      {
        role: 'user',
        content: `Peli: ${input.gameName}\n\n${excerpts ? `Lisäosien otteet:\n${excerpts}\n\n` : ''}Kysymys:\n${input.question}`,
      },
    ],
  });
  return answerText(response, 'En saanut vastausta säännöistä.');
}

export function claudeConfigured() {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

const TERMS_SYSTEM = `You turn a board game rules question into search terms for finding the right passages in the game's rulebooks. The rulebooks may be written in English or Finnish, whatever language the question is in.
Reply with search terms only, one per line, with no numbering or explanations.
Give 8 to 20 terms: the game's own rule vocabulary in English and in Finnish (basic forms), close synonyms, and the rule concepts an answer would mention, such as phase or card type names.
Use the earlier conversation to understand short follow-up questions.`;

/**
 * Rewrites a question as search terms in the rulebooks' likely languages,
 * so a Finnish question still finds passages in an English rulebook.
 */
export async function searchTermsFor(input: {
  gameName: string;
  history: { speaker: 'user' | 'assistant'; text: string }[];
  question: string;
}) {
  const client = new Anthropic();
  const recent = input.history
    .slice(-4)
    .map(
      message =>
        `${message.speaker === 'user' ? 'Kysyjä' : 'Pelikaveri'}: ${message.text.slice(0, 400)}`
    )
    .join('\n');
  const params = {
    model: process.env.CLAUDE_CHAT_MODEL || 'claude-opus-5-5',
    max_tokens: 2000,
    system: TERMS_SYSTEM,
    // Finding search terms is light work, so keep thinking short and quick.
    // The installed SDK predates `output_config` in its types; the API takes it.
    output_config: { effort: 'low' },
    messages: [
      {
        role: 'user' as const,
        content: `Peli: ${input.gameName}\n\nAiempi keskustelu:\n${recent || '(ei)'}\n\nKysymys:\n${input.question}`,
      },
    ],
  };
  const response = await client.messages.create(
    params as Anthropic.MessageCreateParamsNonStreaming
  );
  if (response.stop_reason === 'refusal') return [];
  const text = response.content
    .filter(block => block.type === 'text')
    .map(block => block.text)
    .join('\n');
  return parseSearchTerms(text);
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
      chunk => `[${chunk.source || 'Säännöt'} s. ${chunk.page}]\n${chunk.text}`
    )
    .join('\n\n');
  const response = await client.messages.create({
    model: process.env.CLAUDE_CHAT_MODEL || 'claude-opus-5-5',
    // Thinking shares this limit, so leave room for a full answer.
    max_tokens: 16000,
    system: SYSTEM,
    messages: [
      ...conversation(input.history),
      {
        role: 'user',
        content: `Peli: ${input.gameName}\n\nSääntöotteet:\n${excerpts || '(ei osumia)'}\n\nKysymys:\n${input.question}`,
      },
    ],
  });
  return answerText(response, 'En saanut vastausta sääntöotteista.');
}
