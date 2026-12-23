import { Readable } from 'node:stream';
import { Storage } from '@google-cloud/storage';

const storage = new Storage();

export function bucketName() {
  return process.env.PELIKAVERI_BUCKET || 'celssi-pelikaveri';
}

function file(path: string) {
  return storage.bucket(bucketName()).file(path);
}

export async function createUploadSession(path: string, origin: string | null) {
  const [uri] = await file(path).createResumableUpload({
    metadata: { contentType: 'application/pdf' },
    origin: origin ?? undefined,
  });
  return uri;
}

export async function downloadPdf(path: string) {
  const [buffer] = await file(path).download();
  return buffer;
}

export async function deletePdfFile(path: string) {
  await file(path).delete({ ignoreNotFound: true });
}

/** Removes stored PDFs, the game icon, and any other files of a game. */
export async function deleteGameFiles(
  gameId: string,
  extraPaths: string[] = []
) {
  const prefix = `games/${gameId}/`;
  await storage.bucket(bucketName()).deleteFiles({ prefix, force: true });
  const leftovers = extraPaths.filter(path => path && !path.startsWith(prefix));
  await Promise.all(leftovers.map(path => deletePdfFile(path)));
}

export async function pdfSize(path: string) {
  const [metadata] = await file(path).getMetadata();
  return Number(metadata.size ?? 0);
}

/** Streams part of a stored PDF as a web stream. */
export function pdfStream(path: string, start: number, end: number) {
  const stream = file(path).createReadStream({ start, end, validation: false });
  return Readable.toWeb(stream) as ReadableStream<Uint8Array>;
}

function iconPath(gameId: string) {
  return `games/${gameId}/icon.webp`;
}

export async function saveIcon(gameId: string, image: Buffer) {
  await file(iconPath(gameId)).save(image, {
    contentType: 'image/webp',
    resumable: false,
  });
}

export async function readIcon(gameId: string) {
  const [buffer] = await file(iconPath(gameId)).download();
  return buffer;
}

export async function deleteIcon(gameId: string) {
  await file(iconPath(gameId)).delete({ ignoreNotFound: true });
}
