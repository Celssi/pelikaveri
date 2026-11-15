import { NextRequest, NextResponse } from 'next/server';
import { requireAllowedUser } from '@/lib/apiAuth';
import { iconFromPdf, squareIcon, type Crop } from '@/lib/coverImage';
import { getGame, getPdf, listPdfs, updateGame } from '@/lib/games';
import { deleteIcon, downloadPdf, readIcon, saveIcon } from '@/lib/storage';

export const maxDuration = 120;

const MAX_UPLOAD = 15 * 1024 * 1024;

type Context = { params: Promise<{ id: string }> };

async function allowedGame(request: NextRequest, context: Context) {
  const auth = await requireAllowedUser(request);
  if ('error' in auth && auth.error) return { error: auth.error };
  const { id } = await context.params;
  const game = await getGame(id);
  if (!game) {
    return {
      error: NextResponse.json({ error: 'Peliä ei löydy' }, { status: 404 }),
    };
  }
  return { game };
}

async function store(gameId: string, icon: Buffer) {
  await saveIcon(gameId, icon);
  const iconVersion = Date.now();
  await updateGame(gameId, { iconVersion });
  return NextResponse.json({ iconVersion });
}

/** The game's icon as a WebP image. */
export async function GET(request: NextRequest, context: Context) {
  const found = await allowedGame(request, context);
  if (found.error) return found.error;
  if (!found.game.iconVersion) {
    return NextResponse.json(
      { error: 'Pelillä ei ole kuvaa' },
      { status: 404 }
    );
  }
  const image = await readIcon(found.game.id).catch(() => null);
  if (!image) {
    return NextResponse.json({ error: 'Kuvaa ei löydy' }, { status: 404 });
  }
  return new Response(new Uint8Array(image), {
    headers: {
      'Content-Type': 'image/webp',
      'Cache-Control': 'private, max-age=86400',
    },
  });
}

/** Sets the icon from an uploaded image; the body is the image itself. */
export async function PUT(request: NextRequest, context: Context) {
  const found = await allowedGame(request, context);
  if (found.error) return found.error;
  const type = request.headers.get('content-type') ?? '';
  if (!type.startsWith('image/')) {
    return NextResponse.json(
      { error: 'Valitse kuvatiedosto.' },
      { status: 400 }
    );
  }
  const upload = Buffer.from(await request.arrayBuffer());
  if (upload.length === 0 || upload.length > MAX_UPLOAD) {
    return NextResponse.json(
      { error: 'Kuvan pitää olla alle 15 Mt.' },
      { status: 400 }
    );
  }
  const icon = await squareIcon(upload).catch(() => null);
  if (!icon) {
    return NextResponse.json(
      { error: 'Kuvaa ei voitu lukea. Kokeile JPG- tai PNG-kuvaa.' },
      { status: 400 }
    );
  }
  return store(found.game.id, icon);
}

/**
 * Sets the icon from a rule book page. Body: `{ pdfId?, page?, crop? }`;
 * by default the cover of the first base rules book.
 */
export async function POST(request: NextRequest, context: Context) {
  const found = await allowedGame(request, context);
  if (found.error) return found.error;
  const body = (await request.json().catch(() => ({}))) as {
    pdfId?: unknown;
    page?: unknown;
    crop?: unknown;
  };
  const pdfs = await listPdfs(found.game.id);
  const pdf =
    typeof body.pdfId === 'string'
      ? await getPdf(found.game.id, body.pdfId)
      : (pdfs.find(item => item.role === 'base') ?? pdfs[0]);
  if (!pdf) {
    return NextResponse.json(
      { error: 'Pelillä ei ole sääntökirjaa.' },
      { status: 400 }
    );
  }
  const page = typeof body.page === 'number' && body.page > 0 ? body.page : 1;
  const crop: Crop = body.crop === 'center' ? 'center' : 'top';
  try {
    const icon = await iconFromPdf(await downloadPdf(pdf.gcsPath), page, crop);
    return await store(found.game.id, icon);
  } catch {
    return NextResponse.json(
      { error: 'Kansikuvan teko epäonnistui.' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest, context: Context) {
  const found = await allowedGame(request, context);
  if (found.error) return found.error;
  await deleteIcon(found.game.id);
  await updateGame(found.game.id, { iconVersion: null });
  return NextResponse.json({ iconVersion: null });
}
