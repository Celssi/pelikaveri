import assert from 'node:assert/strict';
import test from 'node:test';
import { chunkPages } from './pdf.ts';
import {
  buildLibrary,
  citedSources,
  pagesFromChunks,
  splitByRole,
} from './bookText.ts';

test('long pages are joined back without the repeated overlap', () => {
  const page = Array.from(
    { length: 120 },
    (_, i) => `Rule line ${i} explains one detail of the game.`
  ).join('\n');
  const chunks = chunkPages([page]).map(chunk => ({
    ...chunk,
    source: 'Book',
  }));
  assert.ok(chunks.length > 1);
  const [joined] = pagesFromChunks(chunks);
  assert.equal(joined.text.replace(/\s+/g, ' '), page.replace(/\s+/g, ' '));
});

test('pages keep their books and numbers', () => {
  const pages = pagesFromChunks([
    { source: 'A', page: 1, text: 'One' },
    { source: 'A', page: 2, text: 'Two' },
    { source: 'B', page: 1, text: 'Other' },
  ]);
  assert.deepEqual(
    pages.map(page => `${page.source}:${page.page}`),
    ['A:1', 'A:2', 'B:1']
  );
});

test('the library tags pages and skips reprinted pages', () => {
  const library = buildLibrary([
    { source: 'Guide', page: 8, text: 'Each round has seven phases.' },
    { source: 'Compilation', page: 9, text: 'Each round has seven  phases.' },
    { source: 'Compilation', page: 10, text: 'Combat comes sixth.' },
  ]);
  assert.match(library.text, /<book name="Guide">\n<page number="8">/);
  assert.equal(library.text.match(/<page /g)?.length, 2);
  assert.deepEqual(library.books, ['Guide', 'Compilation']);
});

test('finds cited pages in an answer, in order and once', () => {
  const answer =
    'Kierros etenee vaiheittain (Rules Compilation s. 9). Taistelu: Rules Compilation s.17, ja lisäksi Rules Compilation s. 9.';
  assert.deepEqual(citedSources(answer, ['Rules Compilation', 'Guide']), {
    sources: ['Rules Compilation s. 9', 'Rules Compilation s. 17'],
    pages: [9, 17],
  });
});

test('chunks break between lines and stay under the size limit', () => {
  const page = Array.from(
    { length: 80 },
    (_, i) => `Sentence ${i} is a complete rule.`
  ).join('\n');
  const chunks = chunkPages([page]);
  assert.ok(chunks.length > 1);
  for (const chunk of chunks) {
    assert.ok(chunk.text.length <= 1800);
    assert.match(chunk.text, /^Sentence \d+ is a complete rule\./);
    assert.match(chunk.text, /rule\.$/);
  }
});

test('a line longer than a chunk is split at a space', () => {
  const words = Array.from({ length: 600 }, (_, i) => `word${i}`).join(' ');
  const chunks = chunkPages([words]);
  assert.ok(chunks.length > 1);
  assert.ok(chunks.every(chunk => chunk.text.length <= 1800));
  assert.ok(chunks.every(chunk => /^word\d+/.test(chunk.text)));
});

test('reads every page of a cited page list', () => {
  const answer =
    'Pelaaja putoaa (Compilation s. 5, s. 13 ja s. 21). Katso myös Compilation s. 48 ja 55.';
  assert.deepEqual(
    citedSources(answer, ['Compilation']).pages,
    [5, 13, 21, 48, 55]
  );
});

test('splits base rules from expansions in use', () => {
  const books = [
    { id: 'b', name: 'Base', role: 'base' as const, active: true },
    { id: 'x', name: 'Exp On', role: 'expansion' as const, active: true },
    { id: 'y', name: 'Exp Off', role: 'expansion' as const, active: false },
  ];
  const { base, expansions } = splitByRole(
    [
      { pdfId: 'b', source: 'Base', page: 1, text: 'b1' },
      { pdfId: '', source: 'Exp On', page: 1, text: 'x1' },
      { pdfId: 'y', source: 'Exp Off', page: 1, text: 'y1' },
      { pdfId: '', source: 'Unknown', page: 1, text: 'u1' },
    ],
    books
  );
  assert.deepEqual(
    base.map(chunk => chunk.text),
    ['b1', 'u1']
  );
  assert.deepEqual(
    expansions.map(chunk => chunk.text),
    ['x1']
  );
});

test('an expansion page that repeats a base page is not sent twice', () => {
  const seen = new Set<string>();
  buildLibrary([{ source: 'Base', page: 1, text: 'Same rule.' }], seen);
  const expansion = buildLibrary(
    [
      { source: 'Exp', page: 4, text: 'Same rule.' },
      { source: 'Exp', page: 5, text: 'New rule.' },
    ],
    seen
  );
  assert.equal(expansion.text.match(/<page /g)?.length, 1);
});
