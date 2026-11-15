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

test('extra search terms find passages in another language', () => {
  const chunks = [
    { page: 3, text: 'Setup: shuffle the encounter deck.' },
    { page: 9, text: 'Each round consists of seven phases.' },
  ];
  assert.equal(searchChunks('Miten vuoro etenee?', chunks).length, 0);
  const hits = searchChunks('Miten vuoro etenee?', chunks, 8, [
    'round',
    'phases',
  ]);
  assert.equal(hits[0]?.page, 9);
});

test('long words also match their inflected forms', () => {
  const hits = searchChunks('pelaajan vuoro', [
    { page: 1, text: 'Pakka sekoitetaan.' },
    { page: 2, text: 'Pelaajat valitsevat sankarit.' },
  ]);
  assert.equal(hits[0]?.page, 2);
});

test('rare words weigh more than words found everywhere', () => {
  const hits = searchChunks('card shadow', [
    { page: 1, text: 'card card card card player card' },
    { page: 2, text: 'card player deck' },
    { page: 3, text: 'Deal one shadow card to each enemy.' },
  ]);
  assert.equal(hits[0]?.page, 3);
});

test('the same passage from two books is used once', () => {
  const text = 'Each round consists of seven phases.';
  const hits = searchChunks('round phases', [
    { page: 9, source: 'Compilation', text },
    { page: 8, source: 'Learn to play', text },
    { page: 12, source: 'Compilation', text: 'Phases end at refresh.' },
  ]);
  assert.equal(hits.length, 2);
});
