import 'server-only';
import { createCanvas, type Canvas } from '@napi-rs/canvas';
import { extractImages, getDocumentProxy, renderPageAsImage } from 'unpdf';
import { recognizeImage } from '@/lib/ocr';
import { pageNeedsFullImage } from '@/lib/pageText';

const MIN_IMAGE = 180;
const MAX_PIXELS = 4_000_000;
const MAX_IMAGES_PER_PAGE = 3;

type RawImage = {
  data: Uint8ClampedArray;
  width: number;
  height: number;
  channels: 1 | 3 | 4;
};

function canvasImport() {
  return import('@napi-rs/canvas');
}

function paintPixels(canvas: Canvas, image: RawImage) {
  const context = canvas.getContext('2d');
  const rgba = context.createImageData(image.width, image.height);
  const { data, channels } = image;
  if (channels === 4) {
    rgba.data.set(data);
  } else {
    for (
      let pixel = 0, target = 0;
      pixel < image.width * image.height;
      pixel++
    ) {
      const offset = pixel * channels;
      const gray = data[offset] ?? 0;
      rgba.data[target++] = channels === 1 ? gray : (data[offset] ?? 0);
      rgba.data[target++] = channels === 1 ? gray : (data[offset + 1] ?? 0);
      rgba.data[target++] = channels === 1 ? gray : (data[offset + 2] ?? 0);
      rgba.data[target++] = 255;
    }
  }
  context.putImageData(rgba, 0, 0);
}

function pixelsToPng(image: RawImage) {
  const scale = Math.min(1, 1600 / Math.max(image.width, image.height));
  const width = Math.max(1, Math.round(image.width * scale));
  const height = Math.max(1, Math.round(image.height * scale));
  const source = createCanvas(image.width, image.height);
  paintPixels(source, image);
  const output = createCanvas(width, height);
  output.getContext('2d').drawImage(source, 0, 0, width, height);
  return output.toBuffer('image/png');
}

async function textFromImages(images: RawImage[]) {
  const selected = images
    .filter(
      image =>
        image.width >= MIN_IMAGE &&
        image.height >= MIN_IMAGE &&
        image.width * image.height <= MAX_PIXELS
    )
    .slice(0, MAX_IMAGES_PER_PAGE);
  const notes = await Promise.all(
    selected.map(image => recognizeImage(pixelsToPng(image)))
  );
  return notes.filter(Boolean);
}

/** Text the PDF itself holds for one page. */
export async function pageText(
  pdf: Awaited<ReturnType<typeof getDocumentProxy>>,
  pageNumber: number
) {
  const page = await pdf.getPage(pageNumber);
  const content = await page.getTextContent();
  const text = content.items
    .map(item => ('str' in item ? item.str + (item.hasEOL ? '\n' : '') : ''))
    .join('');
  page.cleanup();
  return text.replace(/\s+\n/g, '\n').trim();
}

/** Text read with OCR from the page's pictures, or the whole page if empty. */
export async function readOnePage(
  pdf: Awaited<ReturnType<typeof getDocumentProxy>>,
  pageNumber: number,
  text: string
) {
  if (pageNeedsFullImage(text)) {
    const png = await renderPageAsImage(pdf, pageNumber, {
      canvasImport,
      width: 1400,
    });
    return recognizeImage(Buffer.from(png));
  }
  const images = await extractImages(pdf, pageNumber).catch(() => []);
  const notes = await textFromImages(images);
  return notes.join('\n');
}
