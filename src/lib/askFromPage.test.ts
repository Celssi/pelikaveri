import assert from 'node:assert/strict';
import test from 'node:test';
import { askFromPage } from './askFromPage.ts';

test('names the book and the open page, and ends with room to write', () => {
  assert.equal(
    askFromPage('Sceptiikeruusu', 12),
    'Mitä sivulla 12 kirjassa Sceptiikeruusu tarkoittaa: '
  );
  assert.equal(askFromPage('Sceptiikeruusu', 12).endsWith(' '), true);
});

test('keeps the first page as it is', () => {
  assert.equal(
    askFromPage('Sceptiikeruusu', 1),
    'Mitä sivulla 1 kirjassa Sceptiikeruusu tarkoittaa: '
  );
});

test('ignores a book without a name and a page without a number', () => {
  assert.equal(askFromPage('  ', 4), '');
  assert.equal(askFromPage('Sceptiikeruusu', 0), '');
  assert.equal(askFromPage('Sceptiikeruusu', Number.NaN), '');
});
