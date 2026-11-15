import { NextResponse } from 'next/server';
import { claudeConfigured } from '@/lib/claude';

export async function GET() {
  return NextResponse.json({ ok: true, claude: claudeConfigured() });
}
