'use client';

import { Box, Flex, IconButton, Textarea } from '@chakra-ui/react';
import { ArrowUp } from 'lucide-react';
import type { Ref } from 'react';

export function QuestionComposer({
  value,
  busy,
  disabled,
  placeholder,
  onChange,
  onAsk,
  fieldRef,
}: {
  value: string;
  busy: boolean;
  disabled: boolean;
  placeholder: string;
  onChange: (value: string) => void;
  onAsk: () => void;
  /** Lets the owner place the cursor, for instance in a draft question. */
  fieldRef?: Ref<HTMLTextAreaElement>;
}) {
  const canSend = !disabled && !busy && value.trim().length >= 2;
  return (
    <Flex
      as="form"
      align="flex-end"
      gap={2}
      bg="bg.panel"
      borderWidth="1px"
      borderColor="line.strong"
      borderRadius="3xl"
      ps={4}
      pe={1.5}
      py={1.5}
      boxShadow="0 1px 2px rgba(0,0,0,0.04), 0 4px 16px rgba(49,46,129,0.06)"
      _focusWithin={{ borderColor: 'accent.focus' }}
      opacity={disabled ? 0.7 : 1}
      onSubmit={event => {
        event.preventDefault();
        if (canSend) onAsk();
      }}
    >
      {/* One line of text is exactly as tall as the send button, so the
          button sits centred on it and stays at the bottom as text grows. */}
      <Box flex="1" minW={0}>
        <Textarea
          ref={fieldRef}
          value={value}
          onChange={event => onChange(event.target.value)}
          placeholder={placeholder}
          aria-label="Kysymys"
          disabled={disabled}
          rows={1}
          display="block"
          h="auto"
          minH="44px"
          maxH="160px"
          px={0}
          py="11px"
          resize="none"
          borderWidth={0}
          bg="transparent"
          fontSize="md"
          lineHeight="22px"
          css={{ fieldSizing: 'content' }}
          _focusVisible={{ outline: 'none', boxShadow: 'none' }}
          onKeyDown={event => {
            const coarse = window.matchMedia('(pointer: coarse)').matches;
            if (event.key === 'Enter' && !event.shiftKey && !coarse) {
              event.preventDefault();
              if (canSend) onAsk();
            }
          }}
        />
      </Box>
      <IconButton
        type="submit"
        aria-label="Kysy"
        colorPalette="purple"
        borderRadius="full"
        size="lg"
        flexShrink={0}
        loading={busy}
        disabled={!canSend}
      >
        <ArrowUp />
      </IconButton>
    </Flex>
  );
}
