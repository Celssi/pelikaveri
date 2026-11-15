import { NextRequest, NextResponse } from 'next/server';
import { requireAllowedUser } from '@/lib/apiAuth';
import { getGame } from '@/lib/games';
import { createUploadSession } from '@/lib/storage';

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
  if (!game.gcsPath) {
    return NextResponse.json(
      { error: 'Tallennuspolku puuttuu' },
      { status: 400 }
    );
  }
  const uploadUrl = await createUploadSession(
    game.gcsPath,
    request.headers.get('origin')
  );
  return NextResponse.json({ uploadUrl });
}
