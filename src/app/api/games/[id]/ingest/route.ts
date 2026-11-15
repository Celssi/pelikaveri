import { NextRequest, NextResponse } from 'next/server';
import { requireAllowedUser } from '@/lib/apiAuth';
import { getGame, updateGame } from '@/lib/games';
import { reindexGame } from '@/lib/reindex';

export const maxDuration = 900;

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

  try {
    const result = await reindexGame(id);
    if (result.status === 'error') {
      return NextResponse.json(
        { error: 'Kirjoista ei löytynyt tekstiä eikä kuvista sääntöjä.' },
        { status: 422 }
      );
    }
    return NextResponse.json(result);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Sääntöjen luku epäonnistui';
    await updateGame(id, { status: 'error', error: message });
    return NextResponse.json(
      { error: 'Sääntöjen luku epäonnistui' },
      { status: 500 }
    );
  }
}
