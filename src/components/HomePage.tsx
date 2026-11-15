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
import { AppShell } from '@/components/AppShell';
import LoginPage from '@/components/LoginPage';
import { Alert } from '@/components/ui/alert';

type Game = {
  id: string;
  name: string;
  status: string;
  pageCount: number;
  error: string | null;
};

const STATUS: Record<string, string> = {
  uploading: 'Odottaa PDF:ää',
  processing: 'Luetaan sääntöjä',
  ready: 'Valmis',
  error: 'Virhe',
};

export default function HomePage() {
  const { user, loading } = useAuth();
  const [games, setGames] = useState<Game[]>([]);
  const [name, setName] = useState('');
  const [file, setFile] = useState<File | null>(null);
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
        <Spinner />
      </Box>
    );
  }
  if (!user) return <LoginPage />;

  const addGame = async () => {
    if (!file) {
      setError('Valitse sääntöjen PDF.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const created = await api<{ id: string }>('/api/games', {
        method: 'POST',
        body: JSON.stringify({ name }),
      });
      const session = await api<{ uploadUrl: string }>(
        `/api/games/${created.id}/upload-url`,
        { method: 'POST' }
      );
      const uploaded = await fetch(session.uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/pdf' },
        body: file,
      });
      if (!uploaded.ok) throw new Error('PDF:n lähetys epäonnistui');
      await api(`/api/games/${created.id}/ingest`, { method: 'POST' });
      setName('');
      setFile(null);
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
      <Container maxW="lg" py={8}>
        <VStack align="stretch" gap={6}>
          <Box>
            <Heading as="h1" size="xl" mb={2}>
              Pelit
            </Heading>
            <Text color="gray.600">
              Lisää lautapeli ja sen sääntökirja. Kysymykset jäävät pelin omaan
              keskusteluun.
            </Text>
          </Box>

          <Box
            bg="bg.panel"
            borderWidth="1px"
            borderColor="blackAlpha.100"
            borderRadius="2xl"
            p={5}
          >
            <VStack align="stretch" gap={3}>
              <Heading as="h2" size="md">
                Uusi peli
              </Heading>
              <Input
                placeholder="Pelin nimi"
                value={name}
                onChange={event => setName(event.target.value)}
                disabled={busy}
              />
              <Input
                type="file"
                accept="application/pdf,.pdf"
                onChange={event => setFile(event.target.files?.[0] ?? null)}
                disabled={busy}
                p={1}
              />
              {error && <Alert status="error" title={error} />}
              <Button
                colorPalette="purple"
                onClick={() => void addGame()}
                loading={busy}
                loadingText="Luetaan sääntöjä..."
                disabled={name.trim().length < 2 || !file}
              >
                Lisää peli
              </Button>
            </VStack>
          </Box>

          <VStack align="stretch" gap={3}>
            {games.length === 0 && (
              <Text color="gray.600">Ei pelejä vielä.</Text>
            )}
            {games.map(game => (
              <Box
                key={game.id}
                asChild
                bg="bg.panel"
                borderWidth="1px"
                borderColor="blackAlpha.100"
                borderRadius="xl"
                px={4}
                py={3}
              >
                <Link href={`/games/${game.id}`}>
                  <Heading as="h2" size="md">
                    {game.name}
                  </Heading>
                  <Text color="gray.600" fontSize="sm">
                    {STATUS[game.status] ?? game.status}
                    {game.pageCount > 0 ? `, ${game.pageCount} sivua` : ''}
                  </Text>
                  {game.error && (
                    <Text color="red.700" fontSize="sm">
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
