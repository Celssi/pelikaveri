import { NextResponse } from 'next/server';
import { geminiConfigured } from '@/lib/gemini';

export async function GET() {
  return NextResponse.json({ ok: true, gemini: geminiConfigured() });
}
