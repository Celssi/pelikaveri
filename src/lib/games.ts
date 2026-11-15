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

export type ChatMessage = {
  id: string;
  speaker: 'user' | 'assistant';
  text: string;
  authorEmail: string | null;
  pages: number[];
  createdAt: string | null;
};

export type RuleChunk = {
  id: string;
  page: number;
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
  const gcsPath = `games/${ref.id}/rules.pdf`;
  await ref.set({
    name: input.name,
    createdBy: input.email,
    status: 'uploading',
    error: null,
    pageCount: 0,
    chunkCount: 0,
    gcsPath,
    createdAt: FieldValue.serverTimestamp(),
  });
  return { id: ref.id, gcsPath };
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
  chunks: { page: number; text: string }[]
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
    return {
      id: doc.id,
      speaker: data.speaker === 'assistant' ? 'assistant' : 'user',
      text: String(data.text ?? ''),
      authorEmail:
        typeof data.authorEmail === 'string' ? data.authorEmail : null,
      pages,
      createdAt: stamp(data.createdAt),
    };
  });
}

export async function addMessage(
  gameId: string,
  message: {
    speaker: 'user' | 'assistant';
    text: string;
    authorEmail?: string | null;
    pages?: number[];
  }
) {
  const ref = games().doc(gameId).collection('messages').doc();
  await ref.set({
    speaker: message.speaker,
    text: message.text,
    authorEmail: message.authorEmail ?? null,
    pages: message.pages ?? [],
    createdAt: FieldValue.serverTimestamp(),
  });
  return ref.id;
}
