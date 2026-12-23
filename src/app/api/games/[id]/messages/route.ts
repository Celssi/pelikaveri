import { NextRequest, NextResponse } from 'next/server';
import { requireAllowedUser } from '@/lib/apiAuth';
import { answerQuestion } from '@/lib/answer';
import { geminiConfigured } from '@/lib/gemini';
import { historyForModel } from '@/lib/historyForModel';
import { addMessage, clearMessages, getGame, listMessages } from '@/lib/games';

export const maxDuration = 300;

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

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Virheellinen pyyntö' }, { status: 400 });
  }

  const wantsDivider =
    body &&
    typeof body === 'object' &&
    'divider' in body &&
    (body as { divider: unknown }).divider === true;
  if (wantsDivider) {
    await addMessage(id, {
      speaker: 'user',
      text: 'Uusi kysymys',
      kind: 'divider',
    });
    return NextResponse.json({ ok: true });
  }

  if (game.status !== 'ready') {
    return NextResponse.json(
      { error: 'Säännöt eivät ole vielä valmiit.' },
      { status: 409 }
    );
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
  if (!geminiConfigured()) {
    return NextResponse.json(
      { error: 'Gemini ei ole käytössä.' },
      { status: 503 }
    );
  }

  const history = historyForModel(await listMessages(id));
  await addMessage(id, {
    speaker: 'user',
    text,
    authorEmail: auth.email,
  });
  try {
    const answer = await answerQuestion({
      gameId: id,
      gameName: game.name,
      history,
      question: text,
    });
    await addMessage(id, { speaker: 'assistant', ...answer });
    return NextResponse.json(answer);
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
