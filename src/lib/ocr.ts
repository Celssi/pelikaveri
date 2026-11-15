import { spawn } from 'node:child_process';

let language = 'eng+fin';

function runTesseract(image: Buffer, lang: string) {
  return new Promise<{ code: number | null; text: string; error: string }>(
    (resolve, reject) => {
      const child = spawn(
        'tesseract',
        ['stdin', 'stdout', '-l', lang, '--oem', '1', '--psm', '3'],
        { stdio: ['pipe', 'pipe', 'pipe'] }
      );
      const out: Buffer[] = [];
      const err: Buffer[] = [];
      child.stdout.on('data', (chunk: Buffer) => out.push(chunk));
      child.stderr.on('data', (chunk: Buffer) => err.push(chunk));
      child.on('error', reject);
      child.on('close', code => {
        resolve({
          code,
          text: Buffer.concat(out).toString('utf8'),
          error: Buffer.concat(err).toString('utf8'),
        });
      });
      child.stdin.write(image);
      child.stdin.end();
    }
  );
}

export async function recognizeImage(image: Buffer) {
  try {
    let result = await runTesseract(image, language);
    if (
      result.code !== 0 &&
      language !== 'eng' &&
      /failed|error opening data file/i.test(result.error)
    ) {
      language = 'eng';
      result = await runTesseract(image, language);
    }
    if (result.code !== 0) return '';
    return result.text;
  } catch {
    return '';
  }
}
