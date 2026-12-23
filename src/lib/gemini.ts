import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import type { ScoredChunk } from '@/lib/retrieve';
import { parseSearchTerms } from '@/lib/searchTerms';
import { withGeminiRetry } from '@/lib/geminiRetry';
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

const MODEL = process.env.GEMINI_CHAT_MODEL || 'gemini-4-argon';
const TERMS_MODEL = process.env.GEMINI_TERMS_MODEL || 'gemini-3.8-flash';

function geminiClient() {
  return new GoogleGenAI({
    enterprise: true,
    project: process.env.GOOGLE_CLOUD_PROJECT || 'celssi',
    location: process.env.GOOGLE_CLOUD_GEMINI_LOCATION || 'eu',
  });
}

function conversation(
  history: {
    kind?: 'message' | 'divider';
    speaker: 'user' | 'assistant';
    text: string;
  }[]
) {
  return historyForModel(history).map(message => ({
    role: message.speaker === 'assistant' ? 'model' : 'user',
    parts: [{ text: message.text.slice(0, 2000) }],
  }));
}

function answerText(text: string | undefined, fallback: string) {
  const trimmed = text?.trim() ?? '';
  return trimmed || fallback;
}

/**
 * Answers with the game's whole rule books in the prompt. Vertex keeps an
 * implicit cache of a repeated prefix, so later questions reuse the books.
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
  const excerpts = (input.excerpts ?? [])
    .map(chunk => `[${chunk.source} s. ${chunk.page}]\n${chunk.text}`)
    .join('\n\n');
  const books = [input.library, input.expansions].filter(Boolean).join('\n\n');
  const response = await withGeminiRetry(() =>
    geminiClient().models.generateContent({
      model: MODEL,
      contents: [
        ...conversation(input.history),
        {
          role: 'user',
          parts: [
            {
              text: `Peli: ${input.gameName}\n\n${excerpts ? `Lisäosien otteet:\n${excerpts}\n\n` : ''}Kysymys:\n${input.question}`,
            },
          ],
        },
      ],
      config: {
        systemInstruction: `${BOOKS_SYSTEM}\n\n${books}`,
        maxOutputTokens: 16000,
        thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH },
      },
    })
  );
  return answerText(response.text, 'En saanut vastausta säännöistä.');
}

export function geminiConfigured() {
  return true;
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
  const recent = input.history
    .slice(-4)
    .map(
      message =>
        `${message.speaker === 'user' ? 'Kysyjä' : 'Pelikaveri'}: ${message.text.slice(0, 400)}`
    )
    .join('\n');
  const response = await withGeminiRetry(() =>
    geminiClient().models.generateContent({
      model: TERMS_MODEL,
      contents: `Peli: ${input.gameName}\n\nAiempi keskustelu:\n${recent || '(ei)'}\n\nKysymys:\n${input.question}`,
      config: {
        systemInstruction: TERMS_SYSTEM,
        maxOutputTokens: 2000,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    })
  );
  return parseSearchTerms(response.text ?? '');
}

export async function answerRulesQuestion(input: {
  gameName: string;
  history: { speaker: 'user' | 'assistant'; text: string }[];
  question: string;
  excerpts: ScoredChunk[];
}) {
  const excerpts = input.excerpts
    .map(
      chunk => `[${chunk.source || 'Säännöt'} s. ${chunk.page}]\n${chunk.text}`
    )
    .join('\n\n');
  const response = await withGeminiRetry(() =>
    geminiClient().models.generateContent({
      model: MODEL,
      contents: [
        ...conversation(input.history),
        {
          role: 'user',
          parts: [
            {
              text: `Peli: ${input.gameName}\n\nSääntöotteet:\n${excerpts || '(ei osumia)'}\n\nKysymys:\n${input.question}`,
            },
          ],
        },
      ],
      config: {
        systemInstruction: SYSTEM,
        maxOutputTokens: 16000,
        thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH },
      },
    })
  );
  return answerText(response.text, 'En saanut vastausta sääntöotteista.');
}
