import { NextRequest, NextResponse } from 'next/server';
import { requireAllowedUser } from '@/lib/apiAuth';
import { stepIngest } from '@/lib/ingest';

export const maxDuration = 900;

/** Reads the next pages of a running reading. */
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAllowedUser(request);
  if ('error' in auth && auth.error) return auth.error;
  const { id } = await context.params;
  try {
    return NextResponse.json(await stepIngest(id));
  } catch {
    return NextResponse.json(
      { error: 'Sääntöjen luku keskeytyi. Yritetään uudelleen.' },
      { status: 500 }
    );
  }
}
