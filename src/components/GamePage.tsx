'use client';

import { Box, CloseButton, Container, Spinner } from '@chakra-ui/react';
import { RotateCcw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { uploadRulePdfs } from '@/lib/uploadRules';
import { startReading } from '@/lib/readingClient';
import { takeAskDraft } from '@/lib/askDraft';
import { useReading } from '@/lib/useReading';
import { AppShell } from '@/components/AppShell';
import { GameIcon } from '@/components/GameIcon';
import { IconSettings } from '@/components/IconSettings';
import { ChatThread, type ChatMessage } from '@/components/ChatThread';
import { QuestionComposer } from '@/components/QuestionComposer';
import {
  RulesBooks,
  type BookSettings,
  type RulePdf,
} from '@/components/RulesBooks';
import LoginPage from '@/components/LoginPage';
import { Alert } from '@/components/ui/alert';
import { GameLoading, GameNotices, RulesButton } from '@/components/GameParts';
import { gameSubtitle, type Game } from '@/lib/gameLabels';
import { resolveSource } from '@/lib/sourceLink';

export default function GamePage({ id }: { id: string }) {
  const { user, loading } = useAuth();
  const [game, setGame] = useState<Game | null>(null);
  const [pdfs, setPdfs] = useState<RulePdf[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [rulesBusy, setRulesBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const epoch = useRef(0);
  const field = useRef<HTMLTextAreaElement>(null);
  const [asked, setAsked] = useState(false);

  // A question started from an open rule book page arrives as a draft. It
  // replaces whatever the player was writing, so the sentence they see is one
  // they can finish and send themselves.
  useEffect(() => {
    const draft = takeAskDraft();
    if (!draft) return;
    setText(draft);
    setAsked(true);
  }, []);

  // The field stays out of reach while the game loads. Once it accepts
  // questions, put the cursor after the sentence so writing can start.
  useEffect(() => {
    if (!asked || game?.status !== 'ready') return;
    const input = field.current;
    if (!input) return;
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);
  }, [asked, game?.status]);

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
          setLoadError(null);
        })
        .catch(err => {
          if (!active) return;
          setLoadError(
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
  }, [messages.length, pending]);

  useReading(id, Boolean(user) && game?.status === 'processing', {
    onProgress: progress =>
      setGame(current => (current ? { ...current, progress } : current)),
    onFinish: () => void load().catch(() => undefined),
    onError: setError,
  });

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

  const rulesLocked = rulesBusy || game?.status === 'processing';
  const ready = game?.status === 'ready';
  const problem = error ?? loadError;
  const sourceHref = (source: string) => {
    const link = resolveSource(source, pdfs);
    return link ? `/games/${id}/pdfs/${link.pdfId}?page=${link.page}` : null;
  };

  /** Runs a change, shows its error and always reloads the game. */
  const run = async (
    work: () => Promise<unknown>,
    failure: string,
    setFlag: (value: boolean) => void
  ) => {
    setFlag(true);
    setError(null);
    try {
      await work();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : failure);
      await load().catch(() => undefined);
    } finally {
      setFlag(false);
    }
  };

  const addPdfs = (list: File[]) =>
    run(
      () => uploadRulePdfs(id, list),
      'Sääntökirjan lisäys epäonnistui',
      setRulesBusy
    );

  const removePdf = (pdf: RulePdf) => {
    const only = pdfs.length === 1 ? ' Se on pelin ainoa sääntökirja.' : '';
    if (!window.confirm(`Poistetaanko ${pdf.name}?${only}`)) return;
    void run(
      () => api(`/api/games/${id}/pdfs/${pdf.id}`, { method: 'DELETE' }),
      'Sääntökirjan poisto epäonnistui',
      setRulesBusy
    );
  };

  const changeBook = (pdf: RulePdf, settings: BookSettings) => {
    // Show the choice at once; the saved list replaces it when it returns.
    setPdfs(current =>
      current.map(item =>
        item.id === pdf.id
          ? {
              ...item,
              ...settings,
              active:
                settings.role === 'base'
                  ? true
                  : (settings.active ?? item.active),
            }
          : item
      )
    );
    epoch.current += 1;
    void api<{ pdfs: RulePdf[] }>(`/api/games/${id}/pdfs/${pdf.id}`, {
      method: 'PATCH',
      body: JSON.stringify(settings),
    })
      .then(data => setPdfs(data.pdfs))
      .catch(err => {
        setError(
          err instanceof Error
            ? err.message
            : 'Kirjan asetuksen tallennus epäonnistui'
        );
        void load().catch(() => undefined);
      });
  };

  const resetChat = () => {
    if (!window.confirm('Nollataanko keskustelu? Sääntökirjat säilyvät.')) {
      return;
    }
    epoch.current += 1;
    setText('');
    void run(
      () => api(`/api/games/${id}/messages`, { method: 'DELETE' }),
      'Keskustelun nollaus epäonnistui',
      setClearing
    );
  };

  const reprocess = () => {
    const question =
      'Käsitelläänkö sääntökirjat uudelleen? Teksti ja kuvien teksti luetaan uudestaan.';
    if (!window.confirm(question)) return;
    epoch.current += 1;
    void run(
      () => startReading(id, 'all'),
      'Sääntökirjojen luku epäonnistui',
      setRulesBusy
    );
  };

  const ask = async (asked?: string) => {
    const question = (asked ?? text).trim();
    if (question.length < 2 || busy) return;
    setBusy(true);
    setPending(question);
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
      setText(current => current || question);
      await load().catch(() => undefined);
    } finally {
      setPending(null);
      setBusy(false);
    }
  };

  return (
    <AppShell
      fill
      backHref="/"
      title={game?.name ?? 'Peli'}
      icon={<GameIcon gameId={id} version={game?.iconVersion} size={36} />}
      subtitle={gameSubtitle(game, pdfs.length)}
      actions={
        <RulesButton count={pdfs.length} onOpen={() => setRulesOpen(true)} />
      }
      menuItems={[
        {
          value: 'reset',
          label: 'Nollaa keskustelu',
          icon: <RotateCcw />,
          disabled: messages.length === 0 || busy || clearing,
          onSelect: resetChat,
        },
      ]}
    >
      <Box flex="1" minH={0} overflowY="auto">
        <Container
          maxW="2xl"
          px={{ base: 4, md: 6 }}
          pt={{ base: 4, md: 6 }}
          pb={4}
          display="flex"
          flexDirection="column"
          gap={4}
        >
          {game ? (
            <>
              <GameNotices game={game} onAddRules={() => setRulesOpen(true)} />
              <ChatThread
                messages={messages}
                pending={pending}
                canAsk={ready}
                sourceHref={sourceHref}
                onExample={question => void ask(question)}
              />
            </>
          ) : (
            <GameLoading failed={Boolean(problem)} />
          )}
          {asked && (
            <Alert
              status="info"
              borderRadius="xl"
              title="Sääntösivulta tullut kysymys on valmiina chat-kentässä."
              endElement={
                <CloseButton
                  size="sm"
                  aria-label="Piilota ohje"
                  onClick={() => setAsked(false)}
                />
              }
            >
              Lause tuli avoimelta sivulta. Muuta sitä vapaasti ennen lähetystä.
            </Alert>
          )}
          {problem && (
            <Alert status="error" borderRadius="xl" title={problem} />
          )}
          <div ref={bottom} />
        </Container>
      </Box>
      <Box className="composer" flexShrink={0} pt={2} bg="bg.canvas">
        <Container maxW="2xl" px={{ base: 3, md: 6 }}>
          <QuestionComposer
            value={text}
            busy={busy}
            disabled={!ready}
            placeholder={ready ? 'Kysy säännöistä' : 'Odotetaan sääntökirjoja'}
            onChange={setText}
            onAsk={() => void ask()}
            fieldRef={field}
          />
        </Container>
      </Box>
      <RulesBooks
        gameId={id}
        pdfs={pdfs}
        open={rulesOpen}
        locked={rulesLocked}
        reprocessing={rulesBusy}
        onOpenChange={setRulesOpen}
        onAdd={list => void addPdfs(list)}
        onRemove={removePdf}
        onChange={changeBook}
        onReprocess={reprocess}
      >
        <IconSettings
          gameId={id}
          iconVersion={game?.iconVersion}
          onChanged={() => void load().catch(() => undefined)}
          onError={setError}
        />
      </RulesBooks>
    </AppShell>
  );
}
