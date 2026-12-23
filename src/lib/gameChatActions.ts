import { chatFileName, chatMarkdown, downloadText } from '@/lib/chatMarkdown';
import { type ChatMessage } from '@/components/ChatThread';
import { type Game } from '@/lib/gameLabels';

export function exportGameChat(game: Game | null, messages: ChatMessage[]) {
  if (!game || messages.length === 0) return;
  downloadText(chatFileName(game.name), chatMarkdown(game.name, messages));
}

export function confirmDeleteGame(input: {
  game: Game | null;
  id: string;
  epoch: { current: number };
  setDeleting: (value: boolean) => void;
  setError: (value: string | null) => void;
  deleteGame: () => Promise<unknown>;
  onDeleted: () => void;
}) {
  const name = input.game?.name ?? 'peli';
  const question = `Poistetaanko ${name}? Sääntökirjat ja keskustelu poistetaan pysyvästi.`;
  if (!window.confirm(question)) return;
  input.setDeleting(true);
  input.setError(null);
  input.epoch.current += 1;
  void input
    .deleteGame()
    .then(() => input.onDeleted())
    .catch(err => {
      input.setError(
        err instanceof Error ? err.message : 'Pelin poisto epäonnistui'
      );
      input.setDeleting(false);
    });
}

export function confirmResetChat(input: {
  epoch: { current: number };
  setText: (value: string) => void;
  run: (
    work: () => Promise<unknown>,
    failure: string,
    setFlag: (value: boolean) => void
  ) => Promise<void>;
  clearMessages: () => Promise<unknown>;
  setClearing: (value: boolean) => void;
}) {
  if (!window.confirm('Nollataanko keskustelu? Sääntökirjat säilyvät.')) {
    return;
  }
  input.epoch.current += 1;
  input.setText('');
  void input.run(
    input.clearMessages,
    'Keskustelun nollaus epäonnistui',
    input.setClearing
  );
}
