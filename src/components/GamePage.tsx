'use client';

import {
  Box,
  Button,
  Container,
  Heading,
  Spinner,
  Text,
  Textarea,
  VStack,
} from '@chakra-ui/react';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { AppShell } from '@/components/AppShell';
import LoginPage from '@/components/LoginPage';
import { Alert } from '@/components/ui/alert';

type Message = {
  id: string;
  speaker: 'user' | 'assistant';
  text: string;
  authorEmail: string | null;
  pages: number[];
};

type Game = {
  id: string;
  name: string;
  status: string;
  error: string | null;
  pageCount: number;
};

export default function GamePage({ id }: { id: string }) {
  const { user, loading } = useAuth();
  const [game, setGame] = useState<Game | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottom = useRef<HTMLDivElement>(null);

  const load = async () => {
    const data = await api<{ game: Game; messages: Message[] }>(
      `/api/games/${id}`
    );
    setGame(data.game);
    setMessages(data.messages);
  };

  useEffect(() => {
    if (!user) return;
    let active = true;
    const pull = () =>
      api<{ game: Game; messages: Message[] }>(`/api/games/${id}`)
        .then(data => {
          if (!active) return;
          setGame(data.game);
          setMessages(data.messages);
        })
        .catch(err => {
          if (!active) return;
          setError(
            err instanceof Error ? err.message : 'Pelin lataus epäonnistui'
          );
        });
    void pull();
    const timer = window.setInterval(() => {
      void pull();
    }, 4000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [user, id]);

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: 'end' });
  }, [messages.length]);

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

  const ask = async () => {
    const question = text.trim();
    if (question.length < 2) return;
    setBusy(true);
    setError(null);
    setText('');
    try {
      await api(`/api/games/${id}/messages`, {
        method: 'POST',
        body: JSON.stringify({ text: question }),
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kysymys epäonnistui');
      await load().catch(() => undefined);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppShell>
      <Container maxW="lg" py={6}>
        <VStack align="stretch" gap={4}>
          <Box>
            <Heading as="h1" size="xl">
              {game?.name ?? 'Peli'}
            </Heading>
            <Text color="gray.600" fontSize="sm">
              {game?.status === 'ready'
                ? `${game.pageCount} sivua säännöissä. Keskustelu jää muistiin.`
                : 'Säännöt eivät ole vielä valmiit.'}
            </Text>
          </Box>
          {game?.error && <Alert status="error" title={game.error} />}
          {error && <Alert status="error" title={error} />}
          <VStack align="stretch" gap={3} pb={2}>
            {messages.map(message => (
              <Box
                key={message.id}
                alignSelf={
                  message.speaker === 'user' ? 'flex-end' : 'flex-start'
                }
                maxW="92%"
                bg={message.speaker === 'user' ? 'purple.800' : 'bg.panel'}
                color={message.speaker === 'user' ? 'white' : 'inherit'}
                borderWidth={message.speaker === 'user' ? 0 : '1px'}
                borderColor="blackAlpha.100"
                borderRadius="2xl"
                px={4}
                py={3}
              >
                <Text whiteSpace="pre-wrap">{message.text}</Text>
                {message.pages.length > 0 && (
                  <Text
                    fontSize="xs"
                    mt={2}
                    color={
                      message.speaker === 'user' ? 'whiteAlpha.800' : 'gray.600'
                    }
                  >
                    Lähteet:{' '}
                    {message.pages.map(page => `s. ${page}`).join(', ')}
                  </Text>
                )}
              </Box>
            ))}
            <div ref={bottom} />
          </VStack>
          <Box position="sticky" bottom={0} bg="bg.canvas" py={3}>
            <Textarea
              value={text}
              onChange={event => setText(event.target.value)}
              placeholder="Kysy säännöistä"
              disabled={busy || game?.status !== 'ready'}
              rows={3}
              bg="bg.panel"
              onKeyDown={event => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault();
                  void ask();
                }
              }}
            />
            <Button
              mt={3}
              colorPalette="purple"
              onClick={() => void ask()}
              loading={busy}
              loadingText="Mietitään..."
              disabled={game?.status !== 'ready' || text.trim().length < 2}
            >
              Kysy
            </Button>
          </Box>
        </VStack>
      </Container>
    </AppShell>
  );
}
