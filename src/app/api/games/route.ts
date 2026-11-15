import { NextRequest, NextResponse } from 'next/server';
import { requireAllowedUser } from '@/lib/apiAuth';
import { createGame, listGames } from '@/lib/games';
import { recoverStuckGame } from '@/lib/ingest';

export async function GET(request: NextRequest) {
  const auth = await requireAllowedUser(request);
  if ('error' in auth && auth.error) return auth.error;
  const games = await Promise.all((await listGames()).map(recoverStuckGame));
  return NextResponse.json({
    games: games.map(({ ingest, ...game }) => ({
      ...game,
      progress: ingest
        ? { pagesDone: ingest.pagesDone, pagesTotal: ingest.pagesTotal }
        : null,
    })),
  });
}

export async function POST(request: NextRequest) {
  const auth = await requireAllowedUser(request);
  if ('error' in auth && auth.error) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Virheellinen pyyntö' }, { status: 400 });
  }
  const name =
    body && typeof body === 'object' && 'name' in body
      ? String((body as { name: unknown }).name ?? '').trim()
      : '';
  if (name.length < 2 || name.length > 80) {
    return NextResponse.json(
      { error: 'Anna pelille nimi, 2-80 merkkiä.' },
      { status: 400 }
    );
  }

  const game = await createGame({ name, email: auth.email });
  return NextResponse.json(game);
}
