'use client';

import { Box, Flex, IconButton, Textarea } from '@chakra-ui/react';
import { ArrowUp } from 'lucide-react';

export function QuestionComposer({
  value,
  busy,
  disabled,
  placeholder,
  onChange,
  onAsk,
}: {
  value: string;
  busy: boolean;
  disabled: boolean;
  placeholder: string;
  onChange: (value: string) => void;
  onAsk: () => void;
}) {
  const canSend = !disabled && !busy && value.trim().length >= 2;
  return (
    <Flex
      as="form"
      align="flex-end"
      gap={2}
      bg="bg.panel"
      borderWidth="1px"
      borderColor="blackAlpha.200"
      borderRadius="3xl"
      ps={4}
      pe={1.5}
      py={1.5}
      boxShadow="0 1px 2px rgba(0,0,0,0.04), 0 4px 16px rgba(49,46,129,0.06)"
      _focusWithin={{ borderColor: 'purple.400' }}
      opacity={disabled ? 0.7 : 1}
      onSubmit={event => {
        event.preventDefault();
        if (canSend) onAsk();
      }}
    >
      <Box flex="1" minW={0} py={1}>
        <Textarea
          value={value}
          onChange={event => onChange(event.target.value)}
          placeholder={placeholder}
          aria-label="Kysymys"
          disabled={disabled}
          rows={1}
          minH="40px"
          maxH="160px"
          p={0}
          pt={2}
          resize="none"
          borderWidth={0}
          bg="transparent"
          fontSize="md"
          lineHeight="short"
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
