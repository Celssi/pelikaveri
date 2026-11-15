import { NextRequest, NextResponse } from 'next/server';
import { requireAllowedUser } from '@/lib/apiAuth';
import {
  deletePdfDoc,
  getGame,
  getPdf,
  listPdfs,
  publicPdf,
  updatePdfSettings,
} from '@/lib/games';
import { dropBookChunks } from '@/lib/ingest';
import { deletePdfFile, pdfSize, pdfStream } from '@/lib/storage';
import { parseByteRange } from '@/lib/byteRange';

export const maxDuration = 900;

/** Serves the PDF to the in-app reader, in byte ranges when asked. */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string; pdfId: string }> }
) {
  const auth = await requireAllowedUser(request);
  if ('error' in auth && auth.error) return auth.error;
  const { id, pdfId } = await context.params;
  const pdf = await getPdf(id, pdfId);
  if (!pdf) {
    return NextResponse.json(
      { error: 'Sääntökirjaa ei löydy' },
      { status: 404 }
    );
  }
  const size = await pdfSize(pdf.gcsPath);
  const range = parseByteRange(request.headers.get('range'), size);
  if (range === 'invalid') {
    return new Response(null, {
      status: 416,
      headers: { 'Content-Range': `bytes */${size}` },
    });
  }
  const start = range?.start ?? 0;
  const end = range?.end ?? size - 1;
  const headers = new Headers({
    'Content-Type': 'application/pdf',
    'Content-Length': String(end - start + 1),
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'private, max-age=3600',
  });
  if (range) headers.set('Content-Range', `bytes ${start}-${end}/${size}`);
  return new Response(pdfStream(pdf.gcsPath, start, end), {
    status: range ? 206 : 200,
    headers,
  });
}

/**
 * Changes a book's role or whether it is used. Body: `{ role?: 'base' |
 * 'expansion', active?: boolean }`. Base rules are always in use.
 */
export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string; pdfId: string }> }
) {
  const auth = await requireAllowedUser(request);
  if ('error' in auth && auth.error) return auth.error;
  const { id, pdfId } = await context.params;
  const pdf = await getPdf(id, pdfId);
  if (!pdf) {
    return NextResponse.json(
      { error: 'Sääntökirjaa ei löydy' },
      { status: 404 }
    );
  }
  const body = (await request.json().catch(() => ({}))) as {
    role?: unknown;
    active?: unknown;
  };
  const settings: { role?: 'base' | 'expansion'; active?: boolean } = {};
  if (body.role === 'base' || body.role === 'expansion')
    settings.role = body.role;
  if (typeof body.active === 'boolean') settings.active = body.active;
  if (Object.keys(settings).length === 0) {
    return NextResponse.json({ error: 'Virheellinen pyyntö' }, { status: 400 });
  }
  await updatePdfSettings(id, pdfId, settings);
  const pdfs = await listPdfs(id);
  return NextResponse.json({ pdfs: pdfs.map(publicPdf) });
}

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
  return NextResponse.json(await dropBookChunks(id, pdf));
}
