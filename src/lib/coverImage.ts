import { createCanvas, loadImage } from '@napi-rs/canvas';
import { getDocumentProxy, renderPageAsImage } from 'unpdf';

/** Game icons are stored as small square WebP images. */
export const ICON_SIZE = 256;

export type Crop = 'top' | 'center';

function canvasImport() {
  return import('@napi-rs/canvas');
}

/** Scales an image to fill a square, cutting the long side. */
export async function squareIcon(image: Buffer, crop: Crop = 'center') {
  const source = await loadImage(image);
  const side = Math.min(source.width, source.height);
  const x = (source.width - side) / 2;
  const y = crop === 'top' ? 0 : (source.height - side) / 2;
  const canvas = createCanvas(ICON_SIZE, ICON_SIZE);
  const context = canvas.getContext('2d');
  context.drawImage(source, x, y, side, side, 0, 0, ICON_SIZE, ICON_SIZE);
  return canvas.encode('webp', 85);
}

/** Renders a rule book page, usually the cover, as a square icon. */
export async function iconFromPdf(
  pdf: Buffer,
  page = 1,
  crop: Crop = 'center'
) {
  const doc = await getDocumentProxy(new Uint8Array(pdf));
  try {
    const png = await renderPageAsImage(doc, page, {
      canvasImport,
      width: ICON_SIZE * 3,
    });
    return await squareIcon(Buffer.from(png), crop);
  } finally {
    await doc.loadingTask.destroy();
  }
}
