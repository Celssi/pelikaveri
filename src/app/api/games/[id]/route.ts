import { NextRequest, NextResponse } from 'next/server';
import { requireAllowedUser } from '@/lib/apiAuth';
import {
  deleteGame,
  getGame,
  listMessages,
  listPdfPaths,
  listPdfs,
  publicPdf,
} from '@/lib/games';
import { recoverStuckGame } from '@/lib/ingest';
import { deleteGameFiles } from '@/lib/storage';

export const maxDuration = 300;

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAllowedUser(request);
  if ('error' in auth && auth.error) return auth.error;
  const { id } = await context.params;
  const found = await getGame(id);
  if (!found) {
    return NextResponse.json({ error: 'Peliä ei löydy' }, { status: 404 });
  }
  // Recovery may change book states, so the books are listed after it.
  const recovered = recoverStuckGame(found);
  const [{ ingest, ...game }, pdfs, messages] = await Promise.all([
    recovered,
    recovered.then(() => listPdfs(id)),
    listMessages(id),
  ]);
  return NextResponse.json({
    game: {
      ...game,
      progress: ingest
        ? { pagesDone: ingest.pagesDone, pagesTotal: ingest.pagesTotal }
        : null,
    },
    messages,
    pdfs: pdfs.map(publicPdf),
  });
}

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
  const paths = await listPdfPaths(id);
  if (game.gcsPath) paths.push(game.gcsPath);
  await deleteGameFiles(id, paths);
  await deleteGame(id);
  return NextResponse.json({ ok: true });
}
