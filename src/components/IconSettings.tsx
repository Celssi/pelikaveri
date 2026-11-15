'use client';

import { Box, Button, Flex, Text } from '@chakra-ui/react';
import { BookImage, ImageUp, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { GameIcon } from '@/components/GameIcon';
import { api } from '@/lib/api';

/** Pick the game's icon: an own image, a rule book cover, or none. */
export function IconSettings({
  gameId,
  iconVersion,
  onChanged,
  onError,
}: {
  gameId: string;
  iconVersion: number | null | undefined;
  onChanged: () => void;
  onError: (message: string) => void;
}) {
  const inputId = `game-icon-${gameId}`;
  const path = `/api/games/${gameId}/icon`;
  const [busy, setBusy] = useState(false);

  const run = async (request: RequestInit, failure: string) => {
    setBusy(true);
    try {
      await api(path, request);
      onChanged();
    } catch (err) {
      onError(err instanceof Error ? err.message : failure);
    } finally {
      setBusy(false);
    }
  };
  const onUpload = (file: File) =>
    void run(
      {
        method: 'PUT',
        body: file,
        headers: { 'Content-Type': file.type || 'image/jpeg' },
      },
      'Kuvan tallennus epäonnistui'
    );
  const onCover = () =>
    void run({ method: 'POST', body: '{}' }, 'Kansikuvan teko epäonnistui');
  const onRemove = () =>
    void run({ method: 'DELETE' }, 'Kuvan poisto epäonnistui');
  return (
    <Box
      bg="bg.panel"
      borderWidth="1px"
      borderColor="line"
      borderRadius="2xl"
      p={4}
    >
      <Flex align="center" gap={3} mb={3}>
        <GameIcon gameId={gameId} version={iconVersion} size={56} />
        <Box>
          <Text fontWeight="semibold" fontSize="sm">
            Pelin kuvake
          </Text>
          <Text fontSize="xs" color="fg.muted">
            Näkyy pelilistassa ja pelin yläpalkissa.
          </Text>
        </Box>
      </Flex>
      <Flex wrap="wrap" gap={2}>
        <Button
          asChild
          variant="outline"
          size="sm"
          minH="40px"
          borderRadius="lg"
          bg="bg.field"
          aria-disabled={busy}
        >
          <label htmlFor={inputId}>
            <ImageUp />
            Valitse kuva
            <input
              id={inputId}
              className="file-input"
              type="file"
              accept="image/*"
              disabled={busy}
              onChange={event => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (file) onUpload(file);
              }}
            />
          </label>
        </Button>
        <Button
          variant="outline"
          size="sm"
          minH="40px"
          borderRadius="lg"
          bg="bg.field"
          loading={busy}
          onClick={onCover}
        >
          <BookImage />
          Käytä kansikuvaa
        </Button>
        {iconVersion && (
          <Button
            variant="ghost"
            colorPalette="red"
            size="sm"
            minH="40px"
            borderRadius="lg"
            disabled={busy}
            onClick={onRemove}
          >
            <Trash2 />
            Poista
          </Button>
        )}
      </Flex>
    </Box>
  );
}
