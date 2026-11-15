'use client';

import { Box, Flex, Image } from '@chakra-ui/react';
import { BookOpen } from 'lucide-react';
import { useEffect, useState } from 'react';
import { apiBlob } from '@/lib/api';

/** Loads a game's icon with the sign-in token and shows it as a blob URL. */
function useIconUrl(gameId: string, version: number | null | undefined) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!version) return;
    let active = true;
    let created: string | null = null;
    apiBlob(`/api/games/${gameId}/icon?v=${version}`)
      .then(blob => {
        if (!active) return;
        created = URL.createObjectURL(blob);
        setUrl(created);
      })
      .catch(() => undefined);
    return () => {
      active = false;
      if (created) URL.revokeObjectURL(created);
      setUrl(null);
    };
  }, [gameId, version]);
  return version ? url : null;
}

export function GameIcon({
  gameId,
  version,
  size = 44,
}: {
  gameId: string;
  version: number | null | undefined;
  size?: number;
}) {
  const url = useIconUrl(gameId, version);
  if (url) {
    return (
      <Image
        src={url}
        alt=""
        boxSize={`${size}px`}
        borderRadius="xl"
        objectFit="cover"
        flexShrink={0}
      />
    );
  }
  return (
    <Flex
      align="center"
      justify="center"
      boxSize={`${size}px`}
      borderRadius="xl"
      bg="accent.soft"
      color="accent.fg"
      flexShrink={0}
    >
      <Box asChild boxSize={`${Math.round(size * 0.45)}px`}>
        <BookOpen />
      </Box>
    </Flex>
  );
}
