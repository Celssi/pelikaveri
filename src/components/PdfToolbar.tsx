'use client';

import {
  Box,
  Button,
  Flex,
  IconButton,
  Input,
  Text,
} from '@chakra-ui/react';
import {
  ChevronLeft,
  ChevronRight,
  MessageCircleQuestion,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useState } from 'react';

export function PdfToolbar({
  current,
  total,
  zoom,
  onPage,
  onZoom,
  onAsk,
}: {
  current: number;
  total: number;
  zoom: number;
  onPage: (page: number) => void;
  onZoom: (zoom: number) => void;
  /** Starts a question about the open page in the game chat. */
  onAsk?: () => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? String(current);

  return (
    <Flex
      align="center"
      justify="space-between"
      gap={1}
      bg="bg.panel"
      borderWidth="1px"
      borderColor="line.strong"
      borderRadius="full"
      px={1.5}
      py={1}
      boxShadow="0 4px 16px rgba(49,46,129,0.08)"
    >
      <Flex align="center" gap={0.5}>
        <IconButton
          variant="ghost"
          borderRadius="full"
          size="lg"
          aria-label="Edellinen sivu"
          disabled={current <= 1}
          onClick={() => onPage(current - 1)}
        >
          <ChevronLeft />
        </IconButton>
        <Flex
          as="form"
          align="center"
          gap={1.5}
          onSubmit={event => {
            event.preventDefault();
            const page = Number.parseInt(shown, 10);
            if (page > 0) onPage(Math.min(page, total));
            setDraft(null);
          }}
        >
          <Input
            value={shown}
            onChange={event => setDraft(event.target.value)}
            onBlur={() => setDraft(null)}
            onFocus={event => event.target.select()}
            inputMode="numeric"
            aria-label="Sivunumero"
            w="56px"
            h="40px"
            textAlign="center"
            borderRadius="lg"
            bg="bg.field"
            px={1}
          />
          <Text fontSize="sm" color="fg.muted" whiteSpace="nowrap">
            / {total}
          </Text>
        </Flex>
        <IconButton
          variant="ghost"
          borderRadius="full"
          size="lg"
          aria-label="Seuraava sivu"
          disabled={current >= total}
          onClick={() => onPage(current + 1)}
        >
          <ChevronRight />
        </IconButton>
        {onAsk && (
          <Button
            variant="outline"
            size="sm"
            minH="40px"
            ms={1}
            px={3}
            borderRadius="full"
            bg="bg.panel"
            borderColor="line.strong"
            flexShrink={0}
            onClick={onAsk}
          >
            <MessageCircleQuestion />
            <Box as="span" display={{ base: 'none', sm: 'inline' }}>
              Kysy tältä sivulta
            </Box>
          </Button>
        )}
      </Flex>
      <Flex align="center" gap={0.5}>
        <IconButton
          variant="ghost"
          borderRadius="full"
          size="lg"
          aria-label="Pienennä"
          disabled={zoom <= 0.75}
          onClick={() => onZoom(Math.max(0.75, zoom - 0.25))}
        >
          <ZoomOut />
        </IconButton>
        <IconButton
          variant="ghost"
          borderRadius="full"
          size="lg"
          aria-label="Suurenna"
          disabled={zoom >= 3}
          onClick={() => onZoom(Math.min(3, zoom + 0.25))}
        >
          <ZoomIn />
        </IconButton>
      </Flex>
    </Flex>
  );
}
