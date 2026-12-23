import assert from 'node:assert/strict';
import test from 'node:test';
import { historyForModel } from './historyForModel.ts';

function turn(
  speaker: 'user' | 'assistant',
  text: string,
  kind: 'message' | 'divider' = 'message'
) {
  return { speaker, text, kind };
}

test('without a divider, historyForModel keeps the last 12 turns', () => {
  const messages = Array.from({ length: 14 }, (_, index) =>
    turn(index % 2 === 0 ? 'user' : 'assistant', `v${index}`)
  );
  const history = historyForModel(messages);
  assert.equal(history.length, 12);
  assert.equal(history[0]?.text, 'v2');
  assert.equal(history[11]?.text, 'v13');
});

test('a divider clears earlier turns from the model history', () => {
  const history = historyForModel([
    turn('user', 'vanha'),
    turn('assistant', 'vastaus'),
    turn('user', 'Uusi kysymys', 'divider'),
    turn('user', 'uusi'),
  ]);
  assert.deepEqual(history, [{ speaker: 'user', text: 'uusi' }]);
});

test('with only a divider, the model history is empty', () => {
  assert.deepEqual(
    historyForModel([
      turn('user', 'vanha'),
      turn('user', 'Uusi kysymys', 'divider'),
    ]),
    []
  );
});

test('13 turns after a divider send only the last 12', () => {
  const after = Array.from({ length: 13 }, (_, index) =>
    turn(index % 2 === 0 ? 'user' : 'assistant', `u${index}`)
  );
  const history = historyForModel([
    turn('user', 'vanha'),
    turn('user', 'Uusi kysymys', 'divider'),
    ...after,
  ]);
  assert.equal(history.length, 12);
  assert.equal(history[0]?.text, 'u1');
  assert.equal(history[11]?.text, 'u12');
});

test('messages without kind count as normal turns', () => {
  const history = historyForModel([
    { speaker: 'user', text: 'a' },
    { speaker: 'assistant', text: 'b' },
  ]);
  assert.deepEqual(history, [
    { speaker: 'user', text: 'a' },
    { speaker: 'assistant', text: 'b' },
  ]);
});
