import 'server-only';
import {
  FULL_BOOK_CHARS,
  buildLibrary,
  citedSources,
  pagesFromChunks,
  splitByRole,
} from '@/lib/bookText';
import {
  answerFromBooks,
  answerRulesQuestion,
  searchTermsFor,
} from '@/lib/claude';
import { listChunks, listPdfs, type RuleChunk } from '@/lib/games';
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
async function expansionExcerpts(
  gameName: string,
  chunks: RuleChunk[],
  history: Turn[],
  question: string
) {
  const terms = await searchTermsFor({ gameName, history, question }).catch(
    () => []
  );
  return searchChunks(question, chunks, EXCERPTS, terms);
}

/**
 * Answers a rules question from the base rules and the expansions switched
 * on for this game. Books that fit go to Claude whole, so no rule is missed
 * by search: base rules first, then whole expansions, or excerpts of
 * expansions too large to add. When even the base rules are too large, or
 * a whole-book request fails, search excerpts are used instead.
 */
export async function answerQuestion(input: {
  gameId: string;
  gameName: string;
  history: Turn[];
  question: string;
}): Promise<RulesAnswer> {
  const [chunks, pdfs] = await Promise.all([
    listChunks(input.gameId),
    listPdfs(input.gameId),
  ]);
  const { base, expansions } = splitByRole(chunks, pdfs);
  const seen = new Set<string>();
  const baseBooks = buildLibrary(pagesFromChunks(base), seen);
  const expansionBooks = buildLibrary(pagesFromChunks(expansions), seen);
  const fitsBase =
    baseBooks.text.length > 0 && baseBooks.text.length <= FULL_BOOK_CHARS;
  const fitsAll =
    baseBooks.text.length + expansionBooks.text.length <= FULL_BOOK_CHARS;

  if (fitsBase) {
    try {
      const excerpts =
        fitsAll || expansions.length === 0
          ? []
          : await expansionExcerpts(
              input.gameName,
              expansions,
              input.history,
              input.question
            );
      const text = await answerFromBooks({
        gameName: input.gameName,
        library: baseBooks.text,
        expansions: fitsAll ? expansionBooks.text : undefined,
        excerpts,
        history: input.history,
        question: input.question,
      });
      const books = [
        ...new Set([
          ...baseBooks.books,
          ...expansionBooks.books,
          ...excerpts.map(chunk => chunk.source),
        ]),
      ];
      return { text, ...citedSources(text, books) };
    } catch (error) {
      console.error('Koko kirjan vastaus epäonnistui, käytetään hakua', error);
    }
  }
  return answerFromSearch(
    input.gameName,
    [...base, ...expansions],
    input.history,
    input.question
  );
}
