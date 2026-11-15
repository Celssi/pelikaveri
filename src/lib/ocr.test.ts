import assert from 'node:assert/strict';
import test from 'node:test';
import { createCanvas } from '@napi-rs/canvas';
import { recognizeImage } from './ocr.ts';

test('tesseract reads text painted into an image', async () => {
  const canvas = createCanvas(640, 160);
  const context = canvas.getContext('2d');
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, 640, 160);
  context.fillStyle = '#000000';
  context.font = '64px sans-serif';
  context.fillText('Hello rules', 24, 100);
  const text = await recognizeImage(canvas.toBuffer('image/png'));
  assert.match(text, /Hello/i);
});
