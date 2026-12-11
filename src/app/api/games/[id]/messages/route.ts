import { NextRequest, NextResponse } from 'next/server';
import { requireAllowedUser } from '@/lib/apiAuth';
import { answerQuestion } from '@/lib/answer';
import { claudeConfigured } from '@/lib/claude';
import { historyForModel } from '@/lib/history';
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
  const requested = (body && typeof body === 'object' ? body : {}) as {
    text?: unknown;
    divider?: unknown;
  };
  if (requested.divider === true) {
    // "Uusi kysymys": a divider marks a fresh start in the thread but is
    // not a question, so no answer is asked for.
    await addMessage(id, {
      kind: 'divider',
      speaker: 'user',
      text: 'Uusi kysymys',
    });
    return NextResponse.json({ ok: true, divider: true });
  }
  const text = String(requested.text ?? '').trim();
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
  try {
    const answer = await answerQuestion({
      gameId: id,
      gameName: game.name,
      // Everything after the newest divider, so an old conversation never
      // leaks into the new question.
      history: historyForModel(
        history.map(message => ({
          speaker: message.speaker,
          text: message.text,
          kind: message.kind,
        }))
      ),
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
