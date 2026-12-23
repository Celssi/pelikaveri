import assert from 'node:assert/strict';
import test from 'node:test';
import { chatFileName, chatMarkdown } from './chatMarkdown.ts';

test('writes questions, answers and sources as markdown', () => {
  const markdown = chatMarkdown('Azul', [
    {
      id: '1',
      speaker: 'user',
      text: 'Miten peli voitetaan?',
      pages: [],
    },
    {
      id: '2',
      speaker: 'assistant',
      text: 'Eniten pisteitä kerännyt voittaa.',
      pages: [4],
      sources: ['Säännöt, s. 4'],
    },
  ]);
  assert.equal(
    markdown,
    [
      '# Azul',
      '',
      '## Kysymys',
      '',
      'Miten peli voitetaan?',
      '',
      '## Vastaus',
      '',
      'Eniten pisteitä kerännyt voittaa.',
      '',
      'Lähteet: Säännöt, s. 4',
      '',
    ].join('\n')
  );
});

test('falls back to page numbers when sources are missing', () => {
  const markdown = chatMarkdown('Peli', [
    {
      id: '1',
      speaker: 'assistant',
      text: 'Katso valmistelu.',
      pages: [1, 2],
    },
  ]);
  assert.match(markdown, /Lähteet: s\. 1, s\. 2/);
});

test('makes a safe download name from the game title', () => {
  assert.equal(chatFileName('Ticket to Ride'), 'Ticket to Ride.md');
  assert.equal(chatFileName('A/B:C'), 'A B C.md');
  assert.equal(chatFileName('   '), 'keskustelu.md');
});
