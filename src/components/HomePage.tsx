'use client';

import {
  Box,
  Button,
  Container,
  Heading,
  Input,
  Spinner,
  Text,
  VStack,
} from '@chakra-ui/react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { uploadRulePdfs } from '@/lib/uploadRules';
import { AppShell } from '@/components/AppShell';
import { PdfPicker } from '@/components/PdfPicker';
import { StatusChip } from '@/components/StatusChip';
import LoginPage from '@/components/LoginPage';
import { Alert } from '@/components/ui/alert';

type Game = {
  id: string;
  name: string;
  status: string;
  pageCount: number;
  error: string | null;
};

export default function HomePage() {
  const { user, loading } = useAuth();
  const [games, setGames] = useState<Game[]>([]);
  const [name, setName] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
        setError(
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
        <Spinner color="purple.700" />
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
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Pelin lisäys epäonnistui');
      await load().catch(() => undefined);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppShell>
      <Container
        maxW="lg"
        px={{ base: 4, md: 6 }}
        pt={{ base: 5, md: 8 }}
        pb="max(2rem, env(safe-area-inset-bottom))"
      >
        <VStack align="stretch" gap={5}>
          <Box>
            <Heading as="h1" size={{ base: 'lg', md: 'xl' }} mb={1}>
              Pelit
            </Heading>
            <Text color="gray.600">
              Lisää peli ja sen sääntökirjat. Kysymykset jäävät saman pelin
              keskusteluun.
            </Text>
          </Box>

          <Box
            bg="bg.panel"
            borderWidth="1px"
            borderColor="blackAlpha.100"
            borderRadius="2xl"
            p={{ base: 4, md: 5 }}
          >
            <VStack align="stretch" gap={3}>
              <Heading as="h2" size="md">
                Uusi peli
              </Heading>
              <Input
                placeholder="Pelin nimi"
                aria-label="Pelin nimi"
                value={name}
                onChange={event => setName(event.target.value)}
                disabled={busy}
                size="lg"
                borderRadius="xl"
                bg="white"
              />
              <PdfPicker
                id="new-game-pdfs"
                multiple
                disabled={busy}
                onFiles={setFiles}
              />
              {files.length > 0 && (
                <VStack align="stretch" gap={1}>
                  {files.map(file => (
                    <Box
                      key={`${file.name}-${file.size}`}
                      display="flex"
                      alignItems="center"
                      justifyContent="space-between"
                      gap={2}
                      px={3}
                      py={2}
                      borderRadius="lg"
                      bg="blackAlpha.50"
                    >
                      <Text fontSize="sm" lineClamp={1}>
                        {file.name}
                      </Text>
                      <Button
                        size="xs"
                        variant="ghost"
                        minH="44px"
                        disabled={busy}
                        onClick={() =>
                          setFiles(current =>
                            current.filter(item => item !== file)
                          )
                        }
                      >
                        Poista
                      </Button>
                    </Box>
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
                loadingText="Luetaan sääntöjä..."
                disabled={name.trim().length < 2 || files.length === 0}
              >
                Lisää peli
              </Button>
            </VStack>
          </Box>

          <VStack align="stretch" gap={3}>
            {games.length === 0 && (
              <Box
                bg="bg.panel"
                borderWidth="1px"
                borderColor="blackAlpha.100"
                borderRadius="2xl"
                px={4}
                py={8}
                textAlign="center"
              >
                <Text color="gray.600">Ei pelejä vielä.</Text>
              </Box>
            )}
            {games.map(game => (
              <Box
                key={game.id}
                asChild
                bg="bg.panel"
                borderWidth="1px"
                borderColor="blackAlpha.100"
                borderRadius="2xl"
                px={4}
                py={4}
                minH="72px"
                _hover={{ borderColor: 'purple.200' }}
                _active={{ bg: 'purple.50' }}
              >
                <Link href={`/games/${game.id}`}>
                  <Box
                    display="flex"
                    alignItems="flex-start"
                    justifyContent="space-between"
                    gap={3}
                  >
                    <Heading as="h2" size="md" lineClamp={2}>
                      {game.name}
                    </Heading>
                    <StatusChip status={game.status} />
                  </Box>
                  <Text color="gray.600" fontSize="sm" mt={1}>
                    {game.pageCount > 0
                      ? `${game.pageCount} sivua`
                      : 'Sääntöjä ei ole vielä luettu'}
                  </Text>
                  {game.error && (
                    <Text color="red.700" fontSize="sm" mt={1} lineClamp={2}>
                      {game.error}
                    </Text>
                  )}
                </Link>
              </Box>
            ))}
          </VStack>
        </VStack>
      </Container>
    </AppShell>
  );
}
