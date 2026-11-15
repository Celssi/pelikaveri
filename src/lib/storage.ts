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
