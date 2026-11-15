import assert from 'node:assert/strict';
import test from 'node:test';
import { chunksToKeep, nextCursor } from './chunkPlan.ts';

const existing = [
  { pdfId: 'a', source: 'Perussäännöt', page: 1 },
  { pdfId: 'b', source: 'Laajennus', page: 1 },
  { pdfId: '', source: 'Vanha kirja', page: 2 },
  { pdfId: '', source: 'Perussäännöt', page: 3 },
];

test('keeps chunks of books that are not read again', () => {
  const kept = chunksToKeep(
    existing,
    [{ id: 'a', name: 'Perussäännöt' }],
    false
  );
  assert.deepEqual(
    kept.map(chunk => chunk.page),
    [1, 2]
  );
  assert.equal(kept[0].pdfId, 'b');
});

test('matches older chunks by book name', () => {
  const kept = chunksToKeep(
    existing,
    [{ id: 'x', name: 'Vanha kirja' }],
    false
  );
  assert.equal(kept.length, 3);
  assert.ok(kept.every(chunk => chunk.source !== 'Vanha kirja'));
});

test('reading everything again keeps nothing', () => {
  assert.deepEqual(chunksToKeep(existing, [], true), []);
});

test('moves to the next book after the last page', () => {
  assert.deepEqual(nextCursor({ pdfIndex: 0, nextPage: 3 }, 10), {
    pdfIndex: 0,
    nextPage: 4,
  });
  assert.deepEqual(nextCursor({ pdfIndex: 0, nextPage: 10 }, 10), {
    pdfIndex: 1,
    nextPage: 1,
  });
});
