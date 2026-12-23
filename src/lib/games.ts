import 'server-only';
import {
  FieldValue,
  type DocumentReference,
  type QueryDocumentSnapshot,
} from 'firebase-admin/firestore';
import { db } from '@/lib/firebase-admin';

export type GameStatus = 'uploading' | 'processing' | 'ready' | 'error';

/** Progress of a rule book reading that runs in short steps. */
export type IngestState = {
  mode: 'new' | 'all';
  pdfIds: string[];
  pageCounts: Record<string, number>;
  pdfIndex: number;
  nextPage: number;
  pagesDone: number;
  pagesTotal: number;
  leaseUntil: number;
  startedAt: number;
};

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
  ingest: IngestState | null;
  /** Changes whenever the game's icon changes; null when it has none. */
  iconVersion: number | null;
};

export type BookRole = 'base' | 'expansion';

export type RulePdf = {
  id: string;
  name: string;
  gcsPath: string;
  pageCount: number;
  status: GameStatus;
  error: string | null;
  /** Base rules are always used; expansions only while switched on. */
  role: BookRole;
  active: boolean;
};

/** What the app is shown of a rule book. */
export function publicPdf(pdf: RulePdf) {
  return {
    id: pdf.id,
    name: pdf.name,
    pageCount: pdf.pageCount,
    status: pdf.status,
    error: pdf.error,
    role: pdf.role,
    active: pdf.active,
  };
}

export type ChatMessage = {
  id: string;
  kind: 'message' | 'divider';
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
  /** Empty for chunks written before chunks remembered their book. */
  pdfId: string;
  text: string;
};

export type NewChunk = Omit<RuleChunk, 'id'>;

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

function toIngest(value: unknown): IngestState | null {
  if (!value || typeof value !== 'object') return null;
  const data = value as Partial<IngestState>;
  if (!Array.isArray(data.pdfIds)) return null;
  return {
    mode: data.mode === 'new' ? 'new' : 'all',
    pdfIds: data.pdfIds.map(String),
    pageCounts: { ...data.pageCounts },
    pdfIndex: Number(data.pdfIndex ?? 0),
    nextPage: Number(data.nextPage ?? 1),
    pagesDone: Number(data.pagesDone ?? 0),
    pagesTotal: Number(data.pagesTotal ?? 0),
    leaseUntil: Number(data.leaseUntil ?? 0),
    startedAt: Number(data.startedAt ?? 0),
  };
}

function toGame(id: string, data: Record<string, unknown>): GameRecord {
  return {
    id,
    name: String(data.name ?? ''),
    createdBy: String(data.createdBy ?? ''),
    status: (data.status as GameStatus) || 'error',
    error: typeof data.error === 'string' ? data.error : null,
    pageCount: Number(data.pageCount ?? 0),
    chunkCount: Number(data.chunkCount ?? 0),
    gcsPath: String(data.gcsPath ?? ''),
    createdAt: stamp(data.createdAt),
    ingest: toIngest(data.ingest),
    iconVersion: typeof data.iconVersion === 'number' ? data.iconVersion : null,
  };
}

export async function getGame(id: string): Promise<GameRecord | null> {
  const snap = await games().doc(id).get();
  if (!snap.exists) return null;
  return toGame(snap.id, snap.data() ?? {});
}

export async function listGames(): Promise<GameRecord[]> {
  const snap = await games().orderBy('createdAt', 'desc').get();
  return snap.docs.map((doc: QueryDocumentSnapshot) =>
    toGame(doc.id, doc.data())
  );
}

/**
 * Takes the step lease of a running reading. Returns null when another
 * request holds it or the game is not being read.
 */
export async function claimIngest(
  gameId: string,
  leaseMs: number
): Promise<IngestState | null> {
  const ref = games().doc(gameId);
  return db().runTransaction(async transaction => {
    const snap = await transaction.get(ref);
    const data = snap.data() ?? {};
    const ingest = toIngest(data.ingest);
    if (data.status !== 'processing' || !ingest) return null;
    const now = Date.now();
    if (ingest.leaseUntil > now) return null;
    transaction.update(ref, { 'ingest.leaseUntil': now + leaseMs });
    return ingest;
  });
}

function staged(gameId: string) {
  return games().doc(gameId).collection('ingestPages');
}

export async function stagePages(
  gameId: string,
  pdfId: string,
  pages: { page: number; text: string }[]
) {
  for (let i = 0; i < pages.length; i += 400) {
    const batch = db().batch();
    pages.slice(i, i + 400).forEach(item => {
      const id = `${pdfId}_${String(item.page).padStart(5, '0')}`;
      batch.set(staged(gameId).doc(id), { pdfId, ...item });
    });
    await batch.commit();
  }
}

export async function listStagedPages(gameId: string) {
  const snap = await staged(gameId).get();
  return snap.docs.map((doc: QueryDocumentSnapshot) => {
    const data = doc.data();
    return {
      pdfId: String(data.pdfId ?? ''),
      page: Number(data.page ?? 0),
      text: String(data.text ?? ''),
    };
  });
}

async function deleteAll(refs: DocumentReference[]) {
  for (let i = 0; i < refs.length; i += 400) {
    const batch = db().batch();
    refs.slice(i, i + 400).forEach(ref => batch.delete(ref));
    await batch.commit();
  }
}

export async function clearStagedPages(gameId: string) {
  await deleteAll(await staged(gameId).listDocuments());
}

export async function updateGame(id: string, patch: Record<string, unknown>) {
  await games().doc(id).set(patch, { merge: true });
}

/** Releases a reading step's lease so the next step can start at once. */
export async function releaseIngest(id: string) {
  await games().doc(id).update({ 'ingest.leaseUntil': 0 });
}

export async function replaceChunks(gameId: string, chunks: NewChunk[]) {
  const col = games().doc(gameId).collection('chunks');
  await deleteAll(await col.listDocuments());
  for (let i = 0; i < chunks.length; i += 400) {
    const batch = db().batch();
    chunks.slice(i, i + 400).forEach((chunk, offset) => {
      const index = i + offset;
      batch.set(col.doc(String(index).padStart(5, '0')), {
        page: chunk.page,
        source: chunk.source,
        pdfId: chunk.pdfId,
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
      pdfId: typeof data.pdfId === 'string' ? data.pdfId : '',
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
      kind: data.kind === 'divider' ? 'divider' : 'message',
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
  await deleteAll(
    await games().doc(gameId).collection('messages').listDocuments()
  );
}

export async function addMessage(
  gameId: string,
  message: {
    speaker: 'user' | 'assistant';
    text: string;
    kind?: 'message' | 'divider';
    authorEmail?: string | null;
    pages?: number[];
    sources?: string[];
  }
) {
  const ref = games().doc(gameId).collection('messages').doc();
  await ref.set({
    speaker: message.speaker,
    text: message.text,
    kind: message.kind === 'divider' ? 'divider' : 'message',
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

/**
 * Books saved before roles existed: the first one is the base rules and
 * the rest are expansions, all in use.
 */
function toPdf(doc: QueryDocumentSnapshot, index = 1): RulePdf {
  const data = doc.data();
  const role: BookRole =
    data.role === 'base' || data.role === 'expansion'
      ? data.role
      : index === 0
        ? 'base'
        : 'expansion';
  return {
    role,
    active: role === 'base' || data.active !== false,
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

/** GCS paths of a game's books, without migrating a legacy single PDF. */
export async function listPdfPaths(gameId: string): Promise<string[]> {
  const snap = await pdfs(gameId).get();
  return snap.docs
    .map((doc: QueryDocumentSnapshot) => String(doc.data().gcsPath ?? ''))
    .filter(Boolean);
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
    return created.exists ? [toPdf(created as QueryDocumentSnapshot, 0)] : [];
  }
  return snap.docs.map((doc: QueryDocumentSnapshot, index: number) =>
    toPdf(doc, index)
  );
}

export async function updatePdfSettings(
  gameId: string,
  pdfId: string,
  settings: { role?: BookRole; active?: boolean }
) {
  const patch: Record<string, unknown> = { ...settings };
  if (settings.role === 'base') patch.active = true;
  await pdfs(gameId).doc(pdfId).set(patch, { merge: true });
}

/**
 * Renames a book and the chunks read from it, so answers cite the new name.
 * Older chunks without a book id are found by the old name and get the id.
 */
export async function renamePdf(
  gameId: string,
  pdf: { id: string; name: string },
  name: string
) {
  const col = games().doc(gameId).collection('chunks');
  const chunks = await listChunks(gameId);
  const own = chunks.filter(chunk =>
    chunk.pdfId ? chunk.pdfId === pdf.id : chunk.source === pdf.name
  );
  for (let i = 0; i < own.length; i += 400) {
    const batch = db().batch();
    own.slice(i, i + 400).forEach(chunk => {
      batch.update(col.doc(chunk.id), { source: name, pdfId: pdf.id });
    });
    await batch.commit();
  }
  await pdfs(gameId).doc(pdf.id).set({ name }, { merge: true });
}

/**
 * Adds a book. Runs as a transaction that also writes the game, so books
 * uploaded at the same time are added one after another and only the first
 * book of a game becomes its base rules.
 */
export async function createPdf(gameId: string, name: string) {
  const gameRef = games().doc(gameId);
  const ref = pdfs(gameId).doc();
  const gcsPath = `games/${gameId}/${ref.id}.pdf`;
  const clean = cleanPdfName(name);
  await db().runTransaction(async transaction => {
    const existing = await transaction.get(pdfs(gameId));
    await transaction.get(gameRef);
    if (existing.size >= 12) {
      throw new Error('Pelissä voi olla enintään 12 sääntökirjaa.');
    }
    transaction.set(ref, {
      name: clean,
      gcsPath,
      pageCount: 0,
      status: 'uploading',
      error: null,
      role: existing.size === 0 ? 'base' : 'expansion',
      active: true,
      createdAt: FieldValue.serverTimestamp(),
    });
    transaction.update(gameRef, {
      booksChangedAt: FieldValue.serverTimestamp(),
    });
  });
  return { id: ref.id, gcsPath, name: clean };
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

const GAME_COLLECTIONS = ['pdfs', 'chunks', 'messages', 'ingestPages'] as const;

/** Removes a game and its books, chunks, messages and reading leftovers. */
export async function deleteGame(gameId: string) {
  const ref = games().doc(gameId);
  const listed = await ref.listCollections();
  const names = new Set([...GAME_COLLECTIONS, ...listed.map(col => col.id)]);
  for (const name of names) {
    await deleteAll(await ref.collection(name).listDocuments());
  }
  await ref.delete();
}
