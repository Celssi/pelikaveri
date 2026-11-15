import { Box, Heading, Text } from '@chakra-ui/react';
import type { ReactNode } from 'react';

type Item = { key: string; text: string };
type Block = { key: string } & (
  | { kind: 'p'; lines: string[] }
  | { kind: 'h'; text: string }
  | { kind: 'ul' | 'ol'; items: Item[] }
);

const BULLET = /^\s*[-*•]\s+/;
const NUMBER = /^\s*\d+[.)]\s+/;
const HEADING = /^\s*#{1,6}\s+/;

function parse(source: string): Block[] {
  const blocks: Block[] = [];
  const lines = source.replace(/\r\n/g, '\n').split('\n');
  for (const [row, raw] of lines.entries()) {
    const line = raw.trimEnd();
    const key = `r${row}`;
    const last = blocks[blocks.length - 1];
    if (line.trim() === '') {
      blocks.push({ key, kind: 'p', lines: [] });
      continue;
    }
    if (HEADING.test(line)) {
      blocks.push({ key, kind: 'h', text: line.replace(HEADING, '') });
      continue;
    }
    const list = BULLET.test(line) ? 'ul' : NUMBER.test(line) ? 'ol' : null;
    if (list) {
      const item = {
        key,
        text: line.replace(list === 'ul' ? BULLET : NUMBER, ''),
      };
      if (last?.kind === list) last.items.push(item);
      else blocks.push({ key, kind: list, items: [item] });
      continue;
    }
    if (last?.kind === 'p') last.lines.push(line);
    else blocks.push({ key, kind: 'p', lines: [line] });
  }
  return blocks.filter(block => block.kind !== 'p' || block.lines.length > 0);
}

function inline(text: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let offset = 0;
  for (const part of text.split(/(\*\*[^*]+\*\*)/g)) {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      nodes.push(<strong key={`b${offset}`}>{part.slice(2, -2)}</strong>);
    } else if (part) {
      nodes.push(part);
    }
    offset += part.length;
  }
  return nodes;
}

/** Renders the small Markdown subset Claude tends to use, without HTML. */
export function RichText({ text }: { text: string }) {
  return (
    <Box display="flex" flexDirection="column" gap={3} lineHeight="tall">
      {parse(text).map(block => {
        if (block.kind === 'h') {
          return (
            <Heading key={block.key} as="h3" size="sm" mt={1}>
              {inline(block.text)}
            </Heading>
          );
        }
        if (block.kind === 'p') {
          return (
            <Text key={block.key} whiteSpace="pre-wrap">
              {inline(block.lines.join('\n'))}
            </Text>
          );
        }
        return (
          <Box
            key={block.key}
            as={block.kind}
            ps={5}
            display="flex"
            flexDirection="column"
            gap={1.5}
            listStyleType={block.kind === 'ul' ? 'disc' : 'decimal'}
          >
            {block.items.map(item => (
              <li key={item.key}>{inline(item.text)}</li>
            ))}
          </Box>
        );
      })}
    </Box>
  );
}
