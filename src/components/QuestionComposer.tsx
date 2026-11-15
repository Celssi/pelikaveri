'use client';

import { Box, Button, Textarea } from '@chakra-ui/react';

export function QuestionComposer({
  value,
  busy,
  disabled,
  onChange,
  onAsk,
}: {
  value: string;
  busy: boolean;
  disabled: boolean;
  onChange: (value: string) => void;
  onAsk: () => void;
}) {
  return (
    <Box className="composer" flexShrink={0} pt={2} bg="bg.canvas">
      <Box
        display="flex"
        alignItems="flex-end"
        gap={2}
        bg="bg.panel"
        borderWidth="1px"
        borderColor="blackAlpha.100"
        borderRadius="2xl"
        p={2}
      >
        <Textarea
          value={value}
          onChange={event => onChange(event.target.value)}
          placeholder="Kysy säännöistä"
          aria-label="Kysymys"
          disabled={disabled}
          rows={1}
          minH="48px"
          maxH="140px"
          resize="none"
          borderWidth={0}
          bg="transparent"
          _focusVisible={{ outline: 'none' }}
          onKeyDown={event => {
            const coarse = window.matchMedia('(pointer: coarse)').matches;
            if (event.key === 'Enter' && !event.shiftKey && !coarse) {
              event.preventDefault();
              onAsk();
            }
          }}
        />
        <Button
          colorPalette="purple"
          minH="44px"
          px={4}
          borderRadius="xl"
          flexShrink={0}
          onClick={onAsk}
          loading={busy}
          disabled={disabled || value.trim().length < 2}
        >
          Kysy
        </Button>
      </Box>
    </Box>
  );
}
