import { NextRequest, NextResponse } from 'next/server';
import { requireAllowedUser } from '@/lib/apiAuth';
import { deletePdfDoc, getGame, getPdf } from '@/lib/games';
import { reindexGame } from '@/lib/reindex';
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
