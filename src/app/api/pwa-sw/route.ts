import { connection } from 'next/server';
import { serviceWorkerResponse } from '@/lib/server/pwaSw';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET() {
  await connection();
  return serviceWorkerResponse();
}

