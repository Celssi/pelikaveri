'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import type { ChatMessage } from '@/components/ChatThread';
import type { Game } from '@/lib/gameLabels';
import type { RulePdf } from '@/components/RulesBooks';

/**
 * The game's chat thread: polling, asking questions, starting a new one
 * without losing the old thread, and clearing everything.
 */
export function useChat(
  id: string,
  signedIn: boolean,
  ready: boolean,
  onGame: (game: Game | null) => void,
  onPdfs: (pdfs: RulePdf[]) => void
) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const [clearing, setClearing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const epoch = useRef(0);

  const load = useCallback(async () => {
    const token = ++epoch.current;
    const data = await api<{
      game: Game;
      messages: ChatMessage[];
      pdfs: RulePdf[];
    }>(`/api/games/${id}`);
    if (token !== epoch.current) return;
    onGame(data.game);
    onPdfs(data.pdfs);
    setMessages(data.messages);
  }, [id, onGame, onPdfs]);

  useEffect(() => {
    if (!signedIn) return;
    let active = true;
    const pull = () => {
      const token = epoch.current;
      return api<{ game: Game; messages: ChatMessage[]; pdfs: RulePdf[] }>(
        `/api/games/${id}`
      )
        .then(data => {
          if (!active || token !== epoch.current) return;
          onGame(data.game);
          onPdfs(data.pdfs);
          setMessages(data.messages);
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
  }, [signedIn, id, onGame, onPdfs]);

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: 'end' });
  }, [messages.length, pending]);

  const ask = useCallback(
    async (asked?: string) => {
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
    },
    [id, text, busy, load]
  );

  /**
   * Starts a new question without touching the old thread: the server adds
   * a divider, and answers from then on ignore the turns before it.
   */
  const newQuestion = useCallback(async () => {
    if (busy || clearing || !ready) return;
    setBusy(true);
    setError(null);
    try {
      await api(`/api/games/${id}/messages`, {
        method: 'POST',
        body: JSON.stringify({ divider: true }),
      });
      await load();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Uuden kysymyksen aloitus epäonnistui'
      );
      await load().catch(() => undefined);
    } finally {
      setBusy(false);
    }
  }, [id, busy, clearing, ready, load]);

  const resetChat = useCallback(() => {
    if (!window.confirm('Nollataanko keskustelu? Sääntökirjat säilyvät.')) {
      return;
    }
    epoch.current += 1;
    setText('');
    setClearing(true);
    setError(null);
    void (async () => {
      try {
        await api(`/api/games/${id}/messages`, { method: 'DELETE' });
        await load();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : 'Keskustelun nollaus epäonnistui'
        );
        await load().catch(() => undefined);
      } finally {
        setClearing(false);
      }
    })();
  }, [id, load]);

  return {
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
  };
}
