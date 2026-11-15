import { NextRequest, NextResponse } from 'next/server';
import { requireAllowedUser } from '@/lib/apiAuth';
import { getGame } from '@/lib/games';
import { startIngest } from '@/lib/ingest';

export const maxDuration = 900;

/**
 * Starts reading rule books. Body `{ mode: 'all' }` reads every book again,
 * otherwise only books that are not ready. The app then calls `/step`.
 */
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
  if (game.status === 'processing' && game.ingest) {
    return NextResponse.json(
      { error: 'Sääntöjä luetaan jo. Odota hetki.' },
      { status: 409 }
    );
  }
  const body = (await request.json().catch(() => ({}))) as { mode?: unknown };
  const mode = body.mode === 'new' ? 'new' : 'all';
  try {
    return NextResponse.json(await startIngest(id, mode));
  } catch {
    return NextResponse.json(
      { error: 'Sääntöjen luvun aloitus epäonnistui' },
      { status: 500 }
    );
  }
}
