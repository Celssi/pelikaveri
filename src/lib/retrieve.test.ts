import assert from 'node:assert/strict';
import test from 'node:test';
import { searchChunks, tokens } from './retrieve.ts';

test('tokens drop short words and accents', () => {
  assert.deepEqual(tokens('Miten liike toimii?'), ['liike', 'toimii']);
});

test('search prefers the page that shares the question words', () => {
  const hits = searchChunks('montako korttia nostetaan', [
    { page: 1, text: 'Pelin alussa sekoitetaan pakka.' },
    { page: 4, text: 'Vuorollaan pelaaja nostaa kaksi korttia pakasta.' },
  ]);
  assert.equal(hits[0]?.page, 4);
});
