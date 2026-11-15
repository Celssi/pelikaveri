'use client';

import { Badge, Box, Button, Flex, Spinner } from '@chakra-ui/react';
import { BookOpen } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import {
  bookCountLabel,
  progressLabel,
  type Game,
  type ReadingProgress,
} from '@/lib/gameLabels';

export function RulesButton({
  count,
  onOpen,
}: {
  count: number;
  onOpen: () => void;
}) {
  return (
    <Button
      variant="outline"
      size="sm"
      minH="40px"
      px={3}
      borderRadius="full"
      bg="bg.panel"
      borderColor="blackAlpha.200"
      flexShrink={0}
      onClick={onOpen}
      aria-label={`Sääntökirjat, ${bookCountLabel(count)}`}
    >
      <BookOpen />
      <Box as="span" display={{ base: 'none', sm: 'inline' }}>
        Säännöt
      </Box>
      <Badge
        colorPalette="purple"
        variant="subtle"
        borderRadius="full"
        px={1.5}
      >
        {count}
      </Badge>
    </Button>
  );
}

export function GameLoading({ failed }: { failed: boolean }) {
  if (failed) return null;
  return (
    <Flex justify="center" py={16}>
      <Spinner color="purple.700" />
    </Flex>
  );
}

function ReadingNotice({ progress }: { progress?: ReadingProgress | null }) {
  const label = progressLabel(progress);
  const share =
    progress && progress.pagesTotal > 0
      ? Math.min(100, (progress.pagesDone / progress.pagesTotal) * 100)
      : 0;
  return (
    <Alert
      status="info"
      borderRadius="xl"
      icon={<Spinner size="sm" />}
      title={
        label ? `Luetaan sääntökirjoja: ${label}` : 'Sääntökirjoja luetaan'
      }
    >
      Pidä tämä sivu auki, niin lukeminen etenee. Jos suljet sivun, lukeminen
      jatkuu, kun avaat pelin uudelleen.
      {label && (
        <Box
          mt={2}
          h="6px"
          borderRadius="full"
          bg="blackAlpha.100"
          overflow="hidden"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(share)}
        >
          <Box
            h="full"
            w={`${share}%`}
            bg="purple.600"
            transition="width 0.4s"
          />
        </Box>
      )}
    </Alert>
  );
}

export function GameNotices({
  game,
  onAddRules,
}: {
  game: Game;
  onAddRules: () => void;
}) {
  if (game.error) {
    return <Alert status="error" borderRadius="xl" title={game.error} />;
  }
  if (game.status === 'processing') {
    return <ReadingNotice progress={game.progress} />;
  }
  if (game.status === 'ready') return null;
  return (
    <Alert
      status="warning"
      borderRadius="xl"
      title="Lisää ainakin yksi sääntö-PDF, niin voit kysyä säännöistä."
      endElement={
        <Button
          size="sm"
          variant="outline"
          minH="40px"
          bg="bg.panel"
          onClick={onAddRules}
        >
          Lisää
        </Button>
      }
    />
  );
}
