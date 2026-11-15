import 'server-only';
import {
  FULL_BOOK_CHARS,
  buildLibrary,
  citedSources,
  pagesFromChunks,
} from '@/lib/bookText';
import {
  answerFromBooks,
  answerRulesQuestion,
  searchTermsFor,
} from '@/lib/claude';
import { listChunks, type RuleChunk } from '@/lib/games';
import { searchChunks } from '@/lib/retrieve';

type Turn = { speaker: 'user' | 'assistant'; text: string };

export type RulesAnswer = { text: string; pages: number[]; sources: string[] };

/** Excerpts sent when the books are too long to send whole. */
const EXCERPTS = 12;

async function answerFromSearch(
  gameName: string,
  chunks: RuleChunk[],
  history: Turn[],
  question: string
): Promise<RulesAnswer> {
  // Search terms let a Finnish question find English rule text. If Claude
  // cannot give them, the question's own words are still searched.
  const terms = await searchTermsFor({ gameName, history, question }).catch(
    () => []
  );
  const excerpts = searchChunks(question, chunks, EXCERPTS, terms);
  const text = await answerRulesQuestion({
    gameName,
    history,
    question,
    excerpts,
  });
  return {
    text,
    pages: [...new Set(excerpts.map(chunk => chunk.page))],
    sources: [
      ...new Set(
        excerpts.map(chunk => `${chunk.source || 'Säännöt'} s. ${chunk.page}`)
      ),
    ],
  };
}

/**
 * Answers a rules question. Books that fit go to Claude whole, so no rule is
 * missed by search; larger collections, or a failed whole-book request, use
 * search excerpts instead.
 */
export async function answerQuestion(input: {
  gameId: string;
  gameName: string;
  history: Turn[];
  question: string;
}): Promise<RulesAnswer> {
  const chunks = await listChunks(input.gameId);
  const library = buildLibrary(pagesFromChunks(chunks));
  if (library.text && library.text.length <= FULL_BOOK_CHARS) {
    try {
      const text = await answerFromBooks({
        gameName: input.gameName,
        library: library.text,
        history: input.history,
        question: input.question,
      });
      return { text, ...citedSources(text, library.books) };
    } catch (error) {
      console.error('Koko kirjan vastaus epäonnistui, käytetään hakua', error);
    }
  }
  return answerFromSearch(
    input.gameName,
    chunks,
    input.history,
    input.question
  );
}
