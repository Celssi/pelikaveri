'use client';

import { Badge, Box, Button, Flex, Spinner } from '@chakra-ui/react';
import { BookOpen } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { bookCountLabel, type Game } from '@/lib/gameLabels';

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
    return (
      <Alert
        status="info"
        borderRadius="xl"
        icon={<Spinner size="sm" />}
        title="Sääntökirjoja luetaan. Voit kysyä, kun ne ovat valmiita."
      />
    );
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
