'use client';

import {
  Box,
  Button,
  Container,
  Flex,
  Heading,
  IconButton,
  Input,
  Spinner,
  Text,
  VStack,
} from '@chakra-ui/react';
import { ChevronRight, FileText, Trash2, X } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { uploadRulePdfs } from '@/lib/uploadRules';
import { AppShell } from '@/components/AppShell';
import { PdfPicker } from '@/components/PdfPicker';
import { GameIcon } from '@/components/GameIcon';
import { StatusChip } from '@/components/StatusChip';
import { progressLabel, type ReadingProgress } from '@/lib/gameLabels';
import LoginPage from '@/components/LoginPage';
import { Alert } from '@/components/ui/alert';

type Game = {
  id: string;
  name: string;
  status: string;
  pageCount: number;
  progress?: ReadingProgress | null;
  iconVersion?: number | null;
  error: string | null;
};

function gameSummary(game: Game) {
  const reading = progressLabel(game.progress);
  if (game.status === 'processing') {
    return reading
      ? `Luetaan, ${reading}. Avaa peli, niin lukeminen jatkuu.`
      : 'Sääntöjä luetaan. Avaa peli, niin lukeminen jatkuu.';
  }
  return game.pageCount > 0
    ? `${game.pageCount} sivua sääntöjä`
    : 'Sääntöjä ei ole vielä luettu';
}

export default function HomePage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [games, setGames] = useState<Game[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const load = async () => {
    const data = await api<{ games: Game[] }>('/api/games');
    setGames(data.games);
  };

  useEffect(() => {
    if (!user) return;
    let active = true;
    api<{ games: Game[] }>('/api/games')
      .then(data => {
        if (active) setGames(data.games);
      })
      .catch(err => {
        if (!active) return;
        setLoadError(
          err instanceof Error ? err.message : 'Pelien lataus epäonnistui'
        );
      });
    return () => {
      active = false;
    };
  }, [user]);

  if (loading) {
    return (
      <Box
        minH="100dvh"
        display="flex"
        alignItems="center"
        justifyContent="center"
      >
        <Spinner color="accent.emphasis" />
      </Box>
    );
  }
  if (!user) return <LoginPage />;

  const addGame = async () => {
    if (files.length === 0) {
      setError('Valitse ainakin yksi sääntö-PDF.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const created = await api<{ id: string }>('/api/games', {
        method: 'POST',
        body: JSON.stringify({ name }),
      });
      await uploadRulePdfs(created.id, files);
      setName('');
      setFiles([]);
      // The reading runs from the game page and shows its progress there.
      router.push(`/games/${created.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Pelin lisäys epäonnistui');
      await load().catch(() => undefined);
    } finally {
      setBusy(false);
    }
  };

  const removeGame = async (game: Game) => {
    const question = `Poistetaanko ${game.name}? Sääntökirjat ja keskustelu poistetaan pysyvästi.`;
    if (!window.confirm(question)) return;
    setRemoving(game.id);
    setDeleteError(null);
    try {
      await api(`/api/games/${game.id}`, { method: 'DELETE' });
      await load();
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : 'Pelin poisto epäonnistui'
      );
    } finally {
      setRemoving(null);
    }
  };

  return (
    <AppShell>
      <Container
        maxW="2xl"
        px={{ base: 4, md: 6 }}
        pt={{ base: 5, md: 8 }}
        pb="max(2rem, env(safe-area-inset-bottom))"
      >
        <VStack align="stretch" gap={8}>
          <Box as="section">
            <Heading as="h1" size={{ base: 'xl', md: '2xl' }} mb={1}>
              Pelit
            </Heading>
            <Text color="fg.muted" mb={4}>
              Valitse peli ja kysy sen säännöistä.
            </Text>
            <VStack align="stretch" gap={2}>
              {loadError && <Alert status="error" title={loadError} />}
              {deleteError && <Alert status="error" title={deleteError} />}
              {!games && !loadError && (
                <Flex justify="center" py={8}>
                  <Spinner color="accent.emphasis" />
                </Flex>
              )}
              {games?.length === 0 && (
                <Box
                  borderWidth="1px"
                  borderStyle="dashed"
                  borderColor="line.strong"
                  borderRadius="2xl"
                  px={4}
                  py={8}
                  textAlign="center"
                >
                  <Text color="fg.muted">
                    Ei pelejä vielä. Lisää ensimmäinen alta.
                  </Text>
                </Box>
              )}
              {games?.map(game => (
                <Flex
                  key={game.id}
                  align="center"
                  gap={1}
                  bg="bg.panel"
                  borderWidth="1px"
                  borderColor="line"
                  borderRadius="2xl"
                  ps={3}
                  pe={1}
                  py={2}
                  minH="72px"
                  transition="border-color 0.15s, background 0.15s"
                  _hover={{ borderColor: 'accent.border' }}
                >
                  <Flex
                    asChild
                    align="center"
                    gap={3}
                    flex="1"
                    minW={0}
                    py={1}
                    borderRadius="xl"
                    _active={{ bg: 'accent.subtle' }}
                  >
                    <Link href={`/games/${game.id}`}>
                      <GameIcon
                        gameId={game.id}
                        version={game.iconVersion}
                        size={48}
                      />
                      <Box flex="1" minW={0}>
                        <Flex align="center" gap={2}>
                          <Heading as="h2" size="md" lineClamp={1}>
                            {game.name}
                          </Heading>
                          {game.status !== 'ready' && (
                            <StatusChip status={game.status} />
                          )}
                        </Flex>
                        <Text color="fg.muted" fontSize="sm" mt={0.5}>
                          {gameSummary(game)}
                        </Text>
                        {game.error && (
                          <Text
                            color="fg.error"
                            fontSize="sm"
                            mt={1}
                            lineClamp={2}
                          >
                            {game.error}
                          </Text>
                        )}
                      </Box>
                      <Box color="fg.subtle" flexShrink={0}>
                        <ChevronRight size={20} />
                      </Box>
                    </Link>
                  </Flex>
                  <IconButton
                    variant="ghost"
                    size="lg"
                    borderRadius="full"
                    color="fg.error"
                    aria-label={`Poista ${game.name}`}
                    disabled={removing === game.id || busy}
                    onClick={() => void removeGame(game)}
                  >
                    <Trash2 />
                  </IconButton>
                </Flex>
              ))}
            </VStack>
          </Box>

          <Box
            as="section"
            bg="bg.panel"
            borderWidth="1px"
            borderColor="line"
            borderRadius="2xl"
            p={{ base: 4, md: 5 }}
          >
            <VStack align="stretch" gap={3}>
              <Box>
                <Heading as="h2" size="md">
                  Lisää peli
                </Heading>
                <Text color="fg.muted" fontSize="sm" mt={0.5}>
                  Anna pelille nimi ja valitse sen sääntökirjat PDF-muodossa.
                </Text>
              </Box>
              <Input
                placeholder="Pelin nimi"
                aria-label="Pelin nimi"
                value={name}
                onChange={event => setName(event.target.value)}
                disabled={busy}
                size="lg"
                borderRadius="xl"
                bg="bg.field"
              />
              <PdfPicker
                id="new-game-pdfs"
                multiple
                disabled={busy}
                onFiles={list => setFiles(current => [...current, ...list])}
              />
              {files.length > 0 && (
                <VStack align="stretch" gap={1}>
                  {files.map(file => (
                    <Flex
                      key={`${file.name}-${file.size}`}
                      align="center"
                      gap={2}
                      ps={3}
                      borderRadius="lg"
                      bg="bg.wash"
                    >
                      <FileText size={16} style={{ flexShrink: 0 }} />
                      <Text fontSize="sm" lineClamp={1} flex="1" minW={0}>
                        {file.name}
                      </Text>
                      <IconButton
                        size="lg"
                        variant="ghost"
                        borderRadius="full"
                        aria-label={`Poista ${file.name}`}
                        disabled={busy}
                        onClick={() =>
                          setFiles(current =>
                            current.filter(item => item !== file)
                          )
                        }
                      >
                        <X />
                      </IconButton>
                    </Flex>
                  ))}
                </VStack>
              )}
              {error && <Alert status="error" title={error} />}
              <Button
                colorPalette="purple"
                size="lg"
                minH="48px"
                borderRadius="xl"
                onClick={() => void addGame()}
                loading={busy}
                loadingText="Lähetetään sääntöjä..."
                disabled={name.trim().length < 2 || files.length === 0}
              >
                Lisää peli
              </Button>
            </VStack>
          </Box>
        </VStack>
      </Container>
    </AppShell>
  );
}
