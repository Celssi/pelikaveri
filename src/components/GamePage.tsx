'use client';

import {
  Box,
  Button,
  Container,
  Heading,
  Spinner,
  Text,
} from '@chakra-ui/react';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { uploadRulePdfs } from '@/lib/uploadRules';
import { AppShell } from '@/components/AppShell';
import { ChatThread, type ChatMessage } from '@/components/ChatThread';
import { QuestionComposer } from '@/components/QuestionComposer';
import { RulesBooks, type RulePdf } from '@/components/RulesBooks';
import { StatusChip } from '@/components/StatusChip';
import LoginPage from '@/components/LoginPage';
import { Alert } from '@/components/ui/alert';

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
  const [pdfs, setPdfs] = useState<RulePdf[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [rulesBusy, setRulesBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const epoch = useRef(0);

  const load = async () => {
    const token = ++epoch.current;
    const data = await api<{
      game: Game;
      messages: ChatMessage[];
      pdfs: RulePdf[];
    }>(`/api/games/${id}`);
    if (token !== epoch.current) return;
    setGame(data.game);
    setMessages(data.messages);
    setPdfs(data.pdfs);
  };

  useEffect(() => {
    if (!user) return;
    let active = true;
    const pull = () => {
      const token = epoch.current;
      return api<{ game: Game; messages: ChatMessage[]; pdfs: RulePdf[] }>(
        `/api/games/${id}`
      )
        .then(data => {
          if (!active || token !== epoch.current) return;
          setGame(data.game);
          setMessages(data.messages);
          setPdfs(data.pdfs);
        })
        .catch(err => {
          if (!active) return;
          setError(
            err instanceof Error ? err.message : 'Pelin lataus epäonnistui'
          );
        });
    };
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
        <Spinner color="purple.700" />
      </Box>
    );
  }
  if (!user) return <LoginPage />;

  const rulesLocked = rulesBusy || game?.status === 'processing';
  const bookCount =
    pdfs.length === 1 ? '1 sääntökirja' : `${pdfs.length} sääntökirjaa`;

  const addPdfs = async (list: File[]) => {
    if (list.length === 0) return;
    setRulesBusy(true);
    setError(null);
    try {
      await uploadRulePdfs(id, list);
      await load();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Sääntökirjan lisäys epäonnistui'
      );
      await load().catch(() => undefined);
    } finally {
      setRulesBusy(false);
    }
  };

  const removePdf = async (pdf: RulePdf) => {
    const question =
      pdfs.length === 1
        ? `Poistetaanko ${pdf.name}? Se on pelin ainoa sääntökirja.`
        : `Poistetaanko ${pdf.name}?`;
    if (!window.confirm(question)) return;
    setRulesBusy(true);
    setError(null);
    try {
      await api(`/api/games/${id}/pdfs/${pdf.id}`, { method: 'DELETE' });
      await load();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Sääntökirjan poisto epäonnistui'
      );
      await load().catch(() => undefined);
    } finally {
      setRulesBusy(false);
    }
  };

  const resetChat = async () => {
    if (!window.confirm('Nollataanko keskustelu? Sääntökirjat säilyvät.')) {
      return;
    }
    epoch.current += 1;
    setClearing(true);
    setError(null);
    try {
      await api(`/api/games/${id}/messages`, { method: 'DELETE' });
      setText('');
      await load();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Keskustelun nollaus epäonnistui'
      );
      await load().catch(() => undefined);
    } finally {
      setClearing(false);
    }
  };

  const reprocess = async () => {
    if (
      !window.confirm(
        'Käsitelläänkö sääntökirjat uudelleen? Teksti ja kuvien teksti luetaan uudestaan.'
      )
    ) {
      return;
    }
    epoch.current += 1;
    setRulesBusy(true);
    setError(null);
    try {
      await api(`/api/games/${id}/ingest`, { method: 'POST' });
      await load();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Sääntökirjojen luku epäonnistui'
      );
      await load().catch(() => undefined);
    } finally {
      setRulesBusy(false);
    }
  };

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
      <Container
        maxW="lg"
        flex="1"
        minH={0}
        display="flex"
        flexDirection="column"
        px={{ base: 4, md: 6 }}
        pt={{ base: 4, md: 6 }}
      >
        <Box
          flex="1"
          minH={0}
          overflowY="auto"
          display="flex"
          flexDirection="column"
          gap={4}
          pb={4}
        >
          <Box>
            <Box
              display="flex"
              alignItems="flex-start"
              justifyContent="space-between"
              gap={3}
            >
              <Heading as="h1" size={{ base: 'lg', md: 'xl' }} lineClamp={2}>
                {game?.name ?? 'Peli'}
              </Heading>
              {game && <StatusChip status={game.status} />}
            </Box>
            <Text color="gray.600" fontSize="sm" mt={1}>
              {game?.status === 'ready'
                ? `${bookCount}, ${game.pageCount} sivua. Keskustelu jää muistiin.`
                : 'Lisää ainakin yksi sääntö-PDF.'}
            </Text>
            {messages.length > 0 && (
              <Button
                variant="ghost"
                size="sm"
                minH="44px"
                mt={2}
                px={3}
                borderRadius="full"
                onClick={() => void resetChat()}
                loading={clearing}
                disabled={busy}
              >
                Nollaa keskustelu
              </Button>
            )}
          </Box>
          <RulesBooks
            gameId={id}
            pdfs={pdfs}
            locked={rulesLocked}
            reprocessing={rulesBusy}
            onAdd={list => void addPdfs(list)}
            onRemove={pdf => void removePdf(pdf)}
            onReprocess={() => void reprocess()}
          />
          {game?.error && <Alert status="error" title={game.error} />}
          {error && <Alert status="error" title={error} />}
          <ChatThread messages={messages} />
          <div ref={bottom} />
        </Box>
        <QuestionComposer
          value={text}
          busy={busy}
          disabled={game?.status !== 'ready'}
          onChange={setText}
          onAsk={() => void ask()}
        />
      </Container>
    </AppShell>
  );
}
