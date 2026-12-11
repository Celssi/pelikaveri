import assert from 'node:assert/strict';
import test from 'node:test';
import { historyForModel, type HistoryTurn } from './history.ts';

function turn(text: string, kind?: HistoryTurn['kind']): HistoryTurn {
  return { speaker: 'user', text, kind };
}

function turns(count: number, kind?: HistoryTurn['kind']): HistoryTurn[] {
  return Array.from({ length: count }, (_, index) =>
    turn(`kysymys ${index + 1}`, kind)
  );
}

test('no divider keeps the end of the conversation', () => {
  const history = turns(5);
  assert.deepEqual(historyForModel(history), history);
});

test('no divider sends at most the last twelve turns', () => {
  const history = turns(20);
  assert.deepEqual(historyForModel(history), history.slice(-12));
});

test('the newest divider empties the history', () => {
  const history = [...turns(4), turn('Uusi kysymys', 'divider')];
  assert.deepEqual(historyForModel(history), []);
});

test('only the turns after the newest divider are sent', () => {
  const history = [
    ...turns(3),
    turn('Uusi kysymys', 'divider'),
    turn('uusi kysymys'),
    turn('vastaus'),
  ];
  assert.deepEqual(historyForModel(history), history.slice(4));
});

test('thirteen turns after a divider send the last twelve', () => {
  const history = [...turns(2), turn('Uusi kysymys', 'divider'), ...turns(13)];
  assert.equal(historyForModel(history).length, 12);
  assert.deepEqual(historyForModel(history), history.slice(-12));
});
