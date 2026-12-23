'use client';

import { Box, Button, Flex, Heading, Spinner, Text } from '@chakra-ui/react';
import { BookOpenText, FileText, MessageCircleQuestion } from 'lucide-react';
import Link from 'next/link';
import { RichText } from '@/components/RichText';

export type ChatMessage = {
  id: string;
  kind?: 'message' | 'divider';
  speaker: 'user' | 'assistant';
  text: string;
  pages: number[];
  sources?: string[];
};

const EXAMPLES = [
  'Miten vuoro etenee?',
  'Miten peli valmistellaan?',
  'Miten peli voitetaan?',
];

function sourceList(message: ChatMessage) {
  if (message.sources && message.sources.length > 0) return message.sources;
  return message.pages.map(page => `s. ${page}`);
}

function AssistantMark({ compact = false }: { compact?: boolean }) {
  return (
    <Flex
      display={compact ? { base: 'none', sm: 'flex' } : 'flex'}
      align="center"
      justify="center"
      boxSize="28px"
      borderRadius="full"
      bg="accent.soft"
      color="accent.fg"
      flexShrink={0}
    >
      <BookOpenText size={15} />
    </Flex>
  );
}

function UserBubble({ text }: { text: string }) {
  return (
    <Box
      alignSelf="flex-end"
      maxW="85%"
      bg="accent.bubble"
      color="white"
      borderRadius="2xl"
      borderBottomRightRadius="md"
      px={4}
      py={2.5}
    >
      <Text whiteSpace="pre-wrap" lineHeight="tall">
        {text}
      </Text>
    </Box>
  );
}

function ThreadDivider({ text }: { text: string }) {
  return (
    <Flex align="center" gap={3} py={1}>
      <Box as="hr" flex="1" borderWidth={0} h="1px" bg="line" />
      <Text
        fontSize="xs"
        fontWeight="semibold"
        color="fg.muted"
        whiteSpace="nowrap"
      >
        {text}
      </Text>
      <Box as="hr" flex="1" borderWidth={0} h="1px" bg="line" />
    </Flex>
  );
}

function SourceChip({ source, href }: { source: string; href: string | null }) {
  const chip = (
    <Flex
      as="span"
      align="center"
      gap={1.5}
      px={3}
      py={href ? 2 : 1}
      borderRadius="full"
      bg="accent.subtle"
      color="accent.fg"
      fontSize="xs"
      maxW="100%"
      transition="background 0.15s"
      _hover={href ? { bg: 'accent.soft' } : undefined}
    >
      <FileText size={12} style={{ flexShrink: 0 }} />
      <Text as="span" lineClamp={1}>
        {source}
      </Text>
    </Flex>
  );
  if (!href) return chip;
  return (
    <Link
      href={href}
      aria-label={`Avaa ${source}`}
      style={{ maxWidth: '100%' }}
    >
      {chip}
    </Link>
  );
}

function AssistantAnswer({
  message,
  sourceHref,
}: {
  message: ChatMessage;
  sourceHref: (source: string) => string | null;
}) {
  const sources = sourceList(message);
  return (
    <Flex gap={3} align="flex-start">
      <AssistantMark compact />
      <Box
        flex="1"
        minW={0}
        bg="bg.panel"
        borderWidth="1px"
        borderColor="line"
        borderRadius="2xl"
        borderTopLeftRadius="md"
        px={{ base: 4, md: 5 }}
        py={{ base: 3, md: 4 }}
      >
        <RichText text={message.text} />
        {sources.length > 0 && (
          <Box mt={4} pt={3} borderTopWidth="1px" borderColor="line">
            <Text fontSize="xs" fontWeight="semibold" color="fg.muted" mb={2}>
              Lähteet
            </Text>
            <Flex wrap="wrap" gap={1.5}>
              {sources.map(source => (
                <SourceChip
                  key={source}
                  source={source}
                  href={sourceHref(source)}
                />
              ))}
            </Flex>
          </Box>
        )}
      </Box>
    </Flex>
  );
}

export function ChatThread({
  messages,
  pending,
  canAsk,
  sourceHref,
  onExample,
}: {
  messages: ChatMessage[];
  pending: string | null;
  canAsk: boolean;
  sourceHref: (source: string) => string | null;
  onExample: (question: string) => void;
}) {
  // The server saves the question before answering, so a poll may already
  // have brought it back while we wait. Dividers are not turns.
  const last = messages[messages.length - 1];
  const echoed =
    last?.kind !== 'divider' &&
    last?.speaker === 'user' &&
    last.text === pending;

  if (messages.length === 0 && !pending) {
    return (
      <Flex
        direction="column"
        align="center"
        textAlign="center"
        gap={3}
        py={{ base: 10, md: 16 }}
        px={2}
      >
        <Flex
          align="center"
          justify="center"
          boxSize="56px"
          borderRadius="2xl"
          bg="accent.soft"
          color="accent.fg"
        >
          <MessageCircleQuestion size={28} />
        </Flex>
        <Heading as="h2" size="lg">
          Mitä haluat tietää?
        </Heading>
        <Text color="fg.muted" maxW="sm">
          Vastaukset haetaan pelin sääntökirjoista, ja jokaisen vastauksen
          lopussa näkyvät sivut, joihin se perustuu.
        </Text>
        {canAsk && (
          <Flex wrap="wrap" justify="center" gap={2} mt={2}>
            {EXAMPLES.map(example => (
              <Button
                key={example}
                variant="outline"
                size="sm"
                minH="44px"
                px={4}
                borderRadius="full"
                bg="bg.panel"
                borderColor="line.strong"
                fontWeight="medium"
                onClick={() => onExample(example)}
              >
                {example}
              </Button>
            ))}
          </Flex>
        )}
      </Flex>
    );
  }

  return (
    <Flex direction="column" gap={5}>
      {messages.map(message =>
        message.kind === 'divider' ? (
          <ThreadDivider key={message.id} text={message.text} />
        ) : message.speaker === 'user' ? (
          <UserBubble key={message.id} text={message.text} />
        ) : (
          <AssistantAnswer
            key={message.id}
            message={message}
            sourceHref={sourceHref}
          />
        )
      )}
      {pending && (
        <>
          {!echoed && <UserBubble text={pending} />}
          <Flex gap={3} align="center" aria-live="polite">
            <AssistantMark />
            <Flex align="center" gap={2} color="fg.muted" fontSize="sm">
              <Spinner size="xs" color="accent.emphasis" />
              Etsin vastausta sääntökirjoista
            </Flex>
          </Flex>
        </>
      )}
    </Flex>
  );
}
