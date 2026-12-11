'use client';

import { Box, Container, Spinner } from '@chakra-ui/react';
import { ArrowRightLeft, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { uploadRulePdfs } from '@/lib/uploadRules';
import { startReading } from '@/lib/readingClient';
import { useReading } from '@/lib/useReading';
import { useChat } from '@/lib/useChat';
import { AppShell } from '@/components/AppShell';
import { GameIcon } from '@/components/GameIcon';
import { IconSettings } from '@/components/IconSettings';
import { ChatThread } from '@/components/ChatThread';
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
  const [rulesOpen, setRulesOpen] = useState(false);
  const [rulesBusy, setRulesBusy] = useState(false);

  const {
    messages,
    text,
    setText,
    busy,
    pending,
    clearing,
    error,
    setError,
    loadError,
    bottom,
    epoch,
    load,
    ask,
    newQuestion,
    resetChat,
  } = useChat(id, Boolean(user), game?.status === 'ready', setGame, setPdfs);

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
          value: 'new-question',
          label: 'Uusi kysymys',
          icon: <ArrowRightLeft />,
          disabled: !ready || busy || clearing,
          onSelect: () => void newQuestion(),
        },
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
