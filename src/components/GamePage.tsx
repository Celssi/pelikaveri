'use client';

import { Box, Spinner } from '@chakra-ui/react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { chatFileName, chatMarkdown, downloadText } from '@/lib/chatMarkdown';
import { uploadRulePdfs } from '@/lib/uploadRules';
import { startReading } from '@/lib/readingClient';
import { takeAskDraft } from '@/lib/askDraft';
import { useReading } from '@/lib/useReading';
import { GamePlay } from '@/components/GamePlay';
import { type ChatMessage } from '@/components/ChatThread';
import { type BookSettings, type RulePdf } from '@/components/RulesBooks';
import LoginPage from '@/components/LoginPage';
import { type Game } from '@/lib/gameLabels';

export default function GamePage({ id }: { id: string }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [game, setGame] = useState<Game | null>(null);
  const [pdfs, setPdfs] = useState<RulePdf[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [deleting, setDeleting] = useState(false);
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
    const timer = window.setTimeout(() => {
      const draft = takeAskDraft();
      if (!draft) return;
      setText(draft);
      setAsked(true);
    }, 0);
    return () => window.clearTimeout(timer);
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

  const applyGame = (data: {
    game: Game;
    messages: ChatMessage[];
    pdfs: RulePdf[];
  }) => {
    setGame(data.game);
    setMessages(data.messages);
    setPdfs(data.pdfs);
  };

  const load = async () => {
    const token = ++epoch.current;
    const data = await api<{
      game: Game;
      messages: ChatMessage[];
      pdfs: RulePdf[];
    }>(`/api/games/${id}`);
    if (token !== epoch.current) return;
    applyGame(data);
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
          applyGame(data);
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
  const problem = error ?? loadError;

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

  const exportChat = () => {
    if (!game || messages.length === 0) return;
    downloadText(chatFileName(game.name), chatMarkdown(game.name, messages));
  };

  const removeGame = () => {
    const name = game?.name ?? 'peli';
    const question = `Poistetaanko ${name}? Sääntökirjat ja keskustelu poistetaan pysyvästi.`;
    if (!window.confirm(question)) return;
    setDeleting(true);
    setError(null);
    epoch.current += 1;
    void api(`/api/games/${id}`, { method: 'DELETE' })
      .then(() => router.push('/'))
      .catch(err => {
        setError(
          err instanceof Error ? err.message : 'Pelin poisto epäonnistui'
        );
        setDeleting(false);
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
    <GamePlay
      id={id}
      game={game}
      pdfs={pdfs}
      messages={messages}
      pending={pending}
      text={text}
      busy={busy}
      clearing={clearing}
      rulesOpen={rulesOpen}
      rulesLocked={rulesLocked}
      rulesBusy={rulesBusy}
      asked={asked}
      problem={problem}
      bottom={bottom}
      field={field}
      onText={setText}
      onAsk={question => void ask(question)}
      onReset={resetChat}
      onExport={exportChat}
      onDelete={removeGame}
      deleting={deleting}
      onRulesOpen={setRulesOpen}
      onDismissAsked={() => setAsked(false)}
      onAdd={list => void addPdfs(list)}
      onRemove={removePdf}
      onChange={changeBook}
      onReprocess={reprocess}
      onIconChanged={() => void load().catch(() => undefined)}
      onIconError={setError}
    />
  );
}
