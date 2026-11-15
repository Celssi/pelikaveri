import { NextRequest, NextResponse } from 'next/server';
import { requireAllowedUser } from '@/lib/apiAuth';
import { cleanPdfName, createPdf, getGame, listPdfs } from '@/lib/games';
import { createUploadSession } from '@/lib/storage';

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
  const pdfs = await listPdfs(id);
  return NextResponse.json({
    pdfs: pdfs.map(pdf => ({
      id: pdf.id,
      name: pdf.name,
      pageCount: pdf.pageCount,
      status: pdf.status,
      error: pdf.error,
    })),
  });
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
  const raw =
    body && typeof body === 'object' && 'name' in body
      ? String((body as { name: unknown }).name ?? '')
      : '';
  const name = cleanPdfName(raw);
  try {
    const pdf = await createPdf(id, name);
    const uploadUrl = await createUploadSession(
      pdf.gcsPath,
      request.headers.get('origin')
    );
    return NextResponse.json({ id: pdf.id, name: pdf.name, uploadUrl });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : 'Sääntökirjan lisäys epäonnistui';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
