import assert from 'node:assert/strict';
import test from 'node:test';
import { parseSearchTerms } from './searchTerms.ts';

test('reads one term per line without list markers', () => {
  assert.deepEqual(parseSearchTerms('- round\n2. phases\n* vuoro\n\nround\n'), [
    'round',
    'phases',
    'vuoro',
  ]);
});
