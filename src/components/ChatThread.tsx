'use client';

import { Box, Text, VStack } from '@chakra-ui/react';

export type ChatMessage = {
  id: string;
  speaker: 'user' | 'assistant';
  text: string;
  pages: number[];
  sources?: string[];
};

function sourceLabel(message: ChatMessage) {
  if (message.sources && message.sources.length > 0) {
    return message.sources.join(', ');
  }
  if (message.pages.length > 0) {
    return message.pages.map(page => `s. ${page}`).join(', ');
  }
  return '';
}

export function ChatThread({ messages }: { messages: ChatMessage[] }) {
  if (messages.length === 0) {
    return (
      <Text color="gray.600" textAlign="center" py={6}>
        Kysy vaikka, miten vuoro etenee.
      </Text>
    );
  }

  return (
    <VStack align="stretch" gap={3}>
      {messages.map(message => {
        const mine = message.speaker === 'user';
        const sources = sourceLabel(message);
        return (
          <Box
            key={message.id}
            alignSelf={mine ? 'flex-end' : 'flex-start'}
            maxW="92%"
            bg={mine ? 'purple.800' : 'bg.panel'}
            color={mine ? 'white' : 'inherit'}
            borderWidth={mine ? 0 : '1px'}
            borderColor="blackAlpha.100"
            borderRadius="2xl"
            borderBottomRightRadius={mine ? 'md' : '2xl'}
            borderBottomLeftRadius={mine ? '2xl' : 'md'}
            px={4}
            py={3}
          >
            <Text whiteSpace="pre-wrap" lineHeight="tall">
              {message.text}
            </Text>
            {sources && (
              <Text
                fontSize="xs"
                mt={2}
                color={mine ? 'whiteAlpha.800' : 'gray.600'}
              >
                Lähteet: {sources}
              </Text>
            )}
          </Box>
        );
      })}
    </VStack>
  );
}
