import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveSource } from './sourceLink.ts';

const pdfs = [
  { id: 'a', name: 'LOTR LCG Rules Compilation' },
  { id: 'b', name: 'lotr_easy_mode' },
];

test('finds the book and page of a source label', () => {
  assert.deepEqual(resolveSource('LOTR LCG Rules Compilation s. 24', pdfs), {
    pdfId: 'a',
    page: 24,
  });
  assert.deepEqual(resolveSource('lotr_easy_mode s.3', pdfs), {
    pdfId: 'b',
    page: 3,
  });
});

test('returns null for unknown books or labels without a page', () => {
  assert.equal(resolveSource('Muu kirja s. 2', pdfs), null);
  assert.equal(resolveSource('s. 24', pdfs), null);
  assert.equal(resolveSource('LOTR LCG Rules Compilation', pdfs), null);
});

test('maps the default label to a single book', () => {
  assert.deepEqual(resolveSource('Säännöt s. 5', [pdfs[0]]), {
    pdfId: 'a',
    page: 5,
  });
});
