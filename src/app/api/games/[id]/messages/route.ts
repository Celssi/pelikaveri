import { NextRequest, NextResponse } from 'next/server';
import { requireAllowedUser } from '@/lib/apiAuth';
import {
  answerRulesQuestion,
  claudeConfigured,
  searchTermsFor,
} from '@/lib/claude';
import {
  addMessage,
  clearMessages,
  getGame,
  listChunks,
  listMessages,
} from '@/lib/games';
import { searchChunks } from '@/lib/retrieve';

export const maxDuration = 120;

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAllowedUser(request);
  if ('error' in auth && auth.error) return auth.error;
  const { id } = await context.params;
  const game = await getGame(id);
  if (!game) {
    return NextResponse.json({ error: 'Peliä ei löydy' }, { status: 404 });
  }
  await clearMessages(id);
  return NextResponse.json({ ok: true });
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAllowedUser(request);
  if ('error' in auth && auth.error) return auth.error;
  const { id } = await context.params;
  const game = await getGame(id);
  if (!game) {
    return NextResponse.json({ error: 'Peliä ei löydy' }, { status: 404 });
  }
  if (game.status !== 'ready') {
    return NextResponse.json(
      { error: 'Säännöt eivät ole vielä valmiit.' },
      { status: 409 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Virheellinen pyyntö' }, { status: 400 });
  }
  const text =
    body && typeof body === 'object' && 'text' in body
      ? String((body as { text: unknown }).text ?? '').trim()
      : '';
  if (text.length < 2 || text.length > 2000) {
    return NextResponse.json(
      { error: 'Kirjoita kysymys, 2-2000 merkkiä.' },
      { status: 400 }
    );
  }
  if (!claudeConfigured()) {
    return NextResponse.json(
      { error: 'Claude ei ole käytössä.' },
      { status: 503 }
    );
  }

  const history = await listMessages(id);
  await addMessage(id, {
    speaker: 'user',
    text,
    authorEmail: auth.email,
  });
  const conversation = history.map(message => ({
    speaker: message.speaker,
    text: message.text,
  }));
  // Search terms let a Finnish question find English rule text. If Claude
  // cannot give them, the question's own words are still searched.
  const [chunks, terms] = await Promise.all([
    listChunks(id),
    searchTermsFor({
      gameName: game.name,
      history: conversation,
      question: text,
    }).catch(() => []),
  ]);
  const excerpts = searchChunks(text, chunks, 8, terms);
  const pages = [...new Set(excerpts.map(chunk => chunk.page))];
  const sources = [
    ...new Set(
      excerpts.map(chunk => `${chunk.source || 'Säännöt'} s. ${chunk.page}`)
    ),
  ];
  try {
    const answer = await answerRulesQuestion({
      gameName: game.name,
      history: conversation,
      question: text,
      excerpts,
    });
    await addMessage(id, {
      speaker: 'assistant',
      text: answer,
      pages,
      sources,
    });
    return NextResponse.json({ text: answer, pages, sources });
  } catch {
    await addMessage(id, {
      speaker: 'assistant',
      text: 'Vastaus epäonnistui. Yritä kysyä uudelleen.',
      pages: [],
      sources: [],
    });
    return NextResponse.json({ error: 'Vastaus epäonnistui' }, { status: 502 });
  }
}
