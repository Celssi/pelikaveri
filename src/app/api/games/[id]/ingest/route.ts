import { NextRequest, NextResponse } from 'next/server';
import { requireAllowedUser } from '@/lib/apiAuth';
import { getGame, replaceChunks, updateGame } from '@/lib/games';
import { chunkPages, pagesFromPdf } from '@/lib/pdf';
import { downloadPdf } from '@/lib/storage';

export const maxDuration = 300;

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

  await updateGame(id, { status: 'processing', error: null });
  try {
    const buffer = await downloadPdf(game.gcsPath);
    const pages = await pagesFromPdf(buffer);
    const chunks = chunkPages(pages);
    if (chunks.length === 0) {
      await updateGame(id, {
        status: 'error',
        pageCount: pages.length,
        chunkCount: 0,
        error:
          'PDF:stä ei löytynyt tekstiä. Skannattu sääntökirja tarvitsee tekstikerroksen.',
      });
      return NextResponse.json(
        { error: 'PDF:stä ei löytynyt tekstiä.' },
        { status: 422 }
      );
    }
    await replaceChunks(id, chunks);
    await updateGame(id, {
      status: 'ready',
      pageCount: pages.length,
      chunkCount: chunks.length,
      error: null,
    });
    return NextResponse.json({
      status: 'ready',
      pageCount: pages.length,
      chunkCount: chunks.length,
    });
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
