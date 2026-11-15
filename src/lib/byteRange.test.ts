import assert from 'node:assert/strict';
import test from 'node:test';
import { parseByteRange } from './byteRange.ts';

test('no header means the whole file', () => {
  assert.equal(parseByteRange(null, 100), null);
});

test('reads start and end, clamping the end to the file', () => {
  assert.deepEqual(parseByteRange('bytes=10-19', 100), { start: 10, end: 19 });
  assert.deepEqual(parseByteRange('bytes=90-200', 100), { start: 90, end: 99 });
  assert.deepEqual(parseByteRange('bytes=50-', 100), { start: 50, end: 99 });
});

test('reads a suffix range', () => {
  assert.deepEqual(parseByteRange('bytes=-10', 100), { start: 90, end: 99 });
});

test('rejects ranges it cannot serve', () => {
  assert.equal(parseByteRange('bytes=100-', 100), 'invalid');
  assert.equal(parseByteRange('bytes=5-2', 100), 'invalid');
  assert.equal(parseByteRange('bytes=0-1,5-6', 100), 'invalid');
  assert.equal(parseByteRange('items=0-1', 100), 'invalid');
});
