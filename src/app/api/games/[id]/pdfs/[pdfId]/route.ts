import { NextRequest, NextResponse } from 'next/server';
import { requireAllowedUser } from '@/lib/apiAuth';
import { deletePdfDoc, getGame, getPdf } from '@/lib/games';
import { reindexGame } from '@/lib/reindex';
import { deletePdfFile } from '@/lib/storage';

export const maxDuration = 900;

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string; pdfId: string }> }
) {
  const auth = await requireAllowedUser(request);
  if ('error' in auth && auth.error) return auth.error;
  const { id, pdfId } = await context.params;
  const game = await getGame(id);
  if (!game) {
    return NextResponse.json({ error: 'Peliä ei löydy' }, { status: 404 });
  }
  if (game.status === 'processing') {
    return NextResponse.json(
      { error: 'Sääntöjä luetaan. Odota hetki.' },
      { status: 409 }
    );
  }
  const pdf = await getPdf(id, pdfId);
  if (!pdf) {
    return NextResponse.json(
      { error: 'Sääntökirjaa ei löydy' },
      { status: 404 }
    );
  }
  await deletePdfFile(pdf.gcsPath);
  await deletePdfDoc(id, pdfId);
  const result = await reindexGame(id);
  return NextResponse.json(result);
}
