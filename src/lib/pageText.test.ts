import assert from 'node:assert/strict';
import test from 'node:test';
import { mergePageText, pageNeedsFullImage } from './pageText.ts';

test('a short page needs the picture read', () => {
  assert.equal(pageNeedsFullImage(''), true);
  assert.equal(pageNeedsFullImage('Sivu 4'), true);
  assert.equal(
    pageNeedsFullImage('Vuorollaan pelaaja nostaa kaksi korttia pakasta.'),
    false
  );
});

test('image text is appended when it is new', () => {
  const merged = mergePageText(
    'Sekoita pakka.',
    'Sininen nappula aloittaa radan ensimmäisestä ruudusta.'
  );
  assert.match(merged, /Sininen nappula/);
  assert.match(merged, /Sekoita pakka/);
});

test('image text that repeats the page is left out', () => {
  const base = 'Sekoita pakka ennen ensimmäistä vuoroa.';
  assert.equal(mergePageText(base, base), base);
});

test('an empty image note is ignored', () => {
  assert.equal(mergePageText('Säännöt.', 'EI'), 'Säännöt.');
});
