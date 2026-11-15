import 'server-only';
import {
  FieldValue,
  type DocumentReference,
  type QueryDocumentSnapshot,
} from 'firebase-admin/firestore';
import { db } from '@/lib/firebase-admin';

export type GameStatus = 'uploading' | 'processing' | 'ready' | 'error';

export type GameRecord = {
  id: string;
  name: string;
  createdBy: string;
  status: GameStatus;
  error: string | null;
  pageCount: number;
  chunkCount: number;
  gcsPath: string;
  createdAt: string | null;
};

export type RulePdf = {
  id: string;
  name: string;
  gcsPath: string;
  pageCount: number;
  status: GameStatus;
  error: string | null;
};

export type ChatMessage = {
  id: string;
  speaker: 'user' | 'assistant';
  text: string;
  authorEmail: string | null;
  pages: number[];
  sources: string[];
  createdAt: string | null;
};

export type RuleChunk = {
  id: string;
  page: number;
  source: string;
  text: string;
};

function stamp(value: unknown): string | null {
  if (typeof value !== 'object' || value === null || !('toDate' in value)) {
    return null;
  }
  const toDate = (value as { toDate?: unknown }).toDate;
  if (typeof toDate !== 'function') return null;
  const date = (toDate as () => Date).call(value);
  return date instanceof Date ? date.toISOString() : null;
}

function games() {
  return db().collection('pelikaveriGames');
}

export async function createGame(input: { name: string; email: string }) {
  const ref = games().doc();
  await ref.set({
    name: input.name,
    createdBy: input.email,
    status: 'uploading',
    error: null,
    pageCount: 0,
    chunkCount: 0,
    gcsPath: '',
    createdAt: FieldValue.serverTimestamp(),
  });
  return { id: ref.id };
}

export async function getGame(id: string): Promise<GameRecord | null> {
  const snap = await games().doc(id).get();
  if (!snap.exists) return null;
  const data = snap.data() ?? {};
  return {
    id: snap.id,
    name: String(data.name ?? ''),
    createdBy: String(data.createdBy ?? ''),
    status: (data.status as GameStatus) || 'error',
    error: typeof data.error === 'string' ? data.error : null,
    pageCount: Number(data.pageCount ?? 0),
    chunkCount: Number(data.chunkCount ?? 0),
    gcsPath: String(data.gcsPath ?? ''),
    createdAt: stamp(data.createdAt),
  };
}

export async function listGames(): Promise<GameRecord[]> {
  const snap = await games().orderBy('createdAt', 'desc').get();
  return snap.docs.map((doc: QueryDocumentSnapshot) => {
    const data = doc.data();
    return {
      id: doc.id,
      name: String(data.name ?? ''),
      createdBy: String(data.createdBy ?? ''),
      status: (data.status as GameStatus) || 'error',
      error: typeof data.error === 'string' ? data.error : null,
      pageCount: Number(data.pageCount ?? 0),
      chunkCount: Number(data.chunkCount ?? 0),
      gcsPath: String(data.gcsPath ?? ''),
      createdAt: stamp(data.createdAt),
    };
  });
}

export async function updateGame(id: string, patch: Record<string, unknown>) {
  await games().doc(id).set(patch, { merge: true });
}

export async function replaceChunks(
  gameId: string,
  chunks: { page: number; source: string; text: string }[]
) {
  const col = games().doc(gameId).collection('chunks');
  const existing = await col.listDocuments();
  for (let i = 0; i < existing.length; i += 400) {
    const batch = db().batch();
    existing.slice(i, i + 400).forEach((doc: DocumentReference) => {
      batch.delete(doc);
    });
    await batch.commit();
  }
  for (let i = 0; i < chunks.length; i += 400) {
    const batch = db().batch();
    chunks.slice(i, i + 400).forEach((chunk, offset) => {
      const index = i + offset;
      batch.set(col.doc(String(index).padStart(5, '0')), {
        page: chunk.page,
        source: chunk.source,
        text: chunk.text,
        index,
      });
    });
    await batch.commit();
  }
}

export async function listChunks(gameId: string): Promise<RuleChunk[]> {
  const snap = await games()
    .doc(gameId)
    .collection('chunks')
    .orderBy('index', 'asc')
    .get();
  return snap.docs.map((doc: QueryDocumentSnapshot) => {
    const data = doc.data();
    return {
      id: doc.id,
      page: Number(data.page ?? 0),
      source: typeof data.source === 'string' ? data.source : '',
      text: String(data.text ?? ''),
    };
  });
}

export async function listMessages(gameId: string): Promise<ChatMessage[]> {
  const snap = await games()
    .doc(gameId)
    .collection('messages')
    .orderBy('createdAt', 'asc')
    .get();
  return snap.docs.map((doc: QueryDocumentSnapshot) => {
    const data = doc.data();
    const pages = Array.isArray(data.pages)
      ? data.pages
          .map((page: unknown) => Number(page))
          .filter((page: number) => page > 0)
      : [];
    const sources = Array.isArray(data.sources)
      ? data.sources.filter((item: unknown) => typeof item === 'string')
      : [];
    return {
      id: doc.id,
      speaker: data.speaker === 'assistant' ? 'assistant' : 'user',
      text: String(data.text ?? ''),
      authorEmail:
        typeof data.authorEmail === 'string' ? data.authorEmail : null,
      pages,
      sources,
      createdAt: stamp(data.createdAt),
    };
  });
}

export async function clearMessages(gameId: string) {
  const existing = await games()
    .doc(gameId)
    .collection('messages')
    .listDocuments();
  for (let i = 0; i < existing.length; i += 400) {
    const batch = db().batch();
    existing.slice(i, i + 400).forEach((doc: DocumentReference) => {
      batch.delete(doc);
    });
    await batch.commit();
  }
}

export async function addMessage(
  gameId: string,
  message: {
    speaker: 'user' | 'assistant';
    text: string;
    authorEmail?: string | null;
    pages?: number[];
    sources?: string[];
  }
) {
  const ref = games().doc(gameId).collection('messages').doc();
  await ref.set({
    speaker: message.speaker,
    text: message.text,
    authorEmail: message.authorEmail ?? null,
    pages: message.pages ?? [],
    sources: message.sources ?? [],
    createdAt: FieldValue.serverTimestamp(),
  });
  return ref.id;
}

function pdfs(gameId: string) {
  return games().doc(gameId).collection('pdfs');
}

function toPdf(doc: QueryDocumentSnapshot): RulePdf {
  const data = doc.data();
  return {
    id: doc.id,
    name: String(data.name ?? 'Säännöt'),
    gcsPath: String(data.gcsPath ?? ''),
    pageCount: Number(data.pageCount ?? 0),
    status: (data.status as GameStatus) || 'error',
    error: typeof data.error === 'string' ? data.error : null,
  };
}

export function cleanPdfName(name: string) {
  const cleaned = name
    .replace(/\.pdf$/i, '')
    .replace(/[\\/]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
  return cleaned || 'Säännöt';
}

export async function listPdfs(gameId: string): Promise<RulePdf[]> {
  const game = await getGame(gameId);
  if (!game) return [];
  const snap = await pdfs(gameId).orderBy('createdAt', 'asc').get();
  if (snap.empty && game.gcsPath) {
    await pdfs(gameId)
      .doc('legacy')
      .set(
        {
          name: 'Säännöt',
          gcsPath: game.gcsPath,
          pageCount: game.pageCount,
          status: game.status === 'ready' ? 'ready' : 'uploading',
          error: null,
          createdAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
    const created = await pdfs(gameId).doc('legacy').get();
    return created.exists ? [toPdf(created as QueryDocumentSnapshot)] : [];
  }
  return snap.docs.map((doc: QueryDocumentSnapshot) => toPdf(doc));
}

export async function createPdf(gameId: string, name: string) {
  const existing = await pdfs(gameId).get();
  if (existing.size >= 12) {
    throw new Error('Pelissä voi olla enintään 12 sääntökirjaa.');
  }
  const ref = pdfs(gameId).doc();
  const gcsPath = `games/${gameId}/${ref.id}.pdf`;
  await ref.set({
    name: cleanPdfName(name),
    gcsPath,
    pageCount: 0,
    status: 'uploading',
    error: null,
    createdAt: FieldValue.serverTimestamp(),
  });
  return { id: ref.id, gcsPath, name: cleanPdfName(name) };
}

export async function getPdf(gameId: string, pdfId: string) {
  const snap = await pdfs(gameId).doc(pdfId).get();
  if (!snap.exists) return null;
  return toPdf(snap as QueryDocumentSnapshot);
}

export async function updatePdf(
  gameId: string,
  pdfId: string,
  patch: Record<string, unknown>
) {
  await pdfs(gameId).doc(pdfId).set(patch, { merge: true });
}

export async function deletePdfDoc(gameId: string, pdfId: string) {
  await pdfs(gameId).doc(pdfId).delete();
}
