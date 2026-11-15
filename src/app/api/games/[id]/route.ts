import { NextRequest, NextResponse } from 'next/server';
import { requireAllowedUser } from '@/lib/apiAuth';
import { getGame, listMessages, listPdfs } from '@/lib/games';

export async function GET(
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
  const [messages, pdfs] = await Promise.all([listMessages(id), listPdfs(id)]);
  return NextResponse.json({
    game,
    messages,
    pdfs: pdfs.map(pdf => ({
      id: pdf.id,
      name: pdf.name,
      pageCount: pdf.pageCount,
      status: pdf.status,
      error: pdf.error,
    })),
  });
}
