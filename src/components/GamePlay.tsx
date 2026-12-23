'use client';

import { Box, CloseButton, Container } from '@chakra-ui/react';
import { Download, MessageCirclePlus, RotateCcw, Trash2 } from 'lucide-react';
import type { RefObject } from 'react';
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
import { Alert } from '@/components/ui/alert';
import { GameLoading, GameNotices, RulesButton } from '@/components/GameParts';
import { gameSubtitle, type Game } from '@/lib/gameLabels';
import { resolveSource } from '@/lib/sourceLink';

export function GamePlay({
  id,
  game,
  pdfs,
  messages,
  pending,
  text,
  busy,
  clearing,
  rulesOpen,
  rulesLocked,
  rulesBusy,
  asked,
  problem,
  bottom,
  field,
  onText,
  onAsk,
  onNewQuestion,
  onReset,
  onExport,
  onDelete,
  deleting,
  onRulesOpen,
  onDismissAsked,
  onAdd,
  onRemove,
  onChange,
  onReprocess,
  onIconChanged,
  onIconError,
}: {
  id: string;
  game: Game | null;
  pdfs: RulePdf[];
  messages: ChatMessage[];
  pending: string | null;
  text: string;
  busy: boolean;
  clearing: boolean;
  rulesOpen: boolean;
  rulesLocked: boolean;
  rulesBusy: boolean;
  asked: boolean;
  problem: string | null;
  bottom: RefObject<HTMLDivElement | null>;
  field: RefObject<HTMLTextAreaElement | null>;
  onText: (value: string) => void;
  onAsk: (asked?: string) => void;
  onNewQuestion: () => void;
  onReset: () => void;
  onExport: () => void;
  onDelete: () => void;
  deleting: boolean;
  onRulesOpen: (open: boolean) => void;
  onDismissAsked: () => void;
  onAdd: (list: File[]) => void;
  onRemove: (pdf: RulePdf) => void;
  onChange: (pdf: RulePdf, settings: BookSettings) => void;
  onReprocess: () => void;
  onIconChanged: () => void;
  onIconError: (message: string) => void;
}) {
  const ready = game?.status === 'ready';
  const sourceHref = (source: string) => {
    const link = resolveSource(source, pdfs);
    return link ? `/games/${id}/pdfs/${link.pdfId}?page=${link.page}` : null;
  };

  return (
    <AppShell
      fill
      backHref="/"
      title={game?.name ?? 'Peli'}
      icon={<GameIcon gameId={id} version={game?.iconVersion} size={36} />}
      subtitle={gameSubtitle(game, pdfs.length)}
      actions={
        <RulesButton count={pdfs.length} onOpen={() => onRulesOpen(true)} />
      }
      menuItems={[
        {
          value: 'new-question',
          label: 'Uusi kysymys',
          icon: <MessageCirclePlus />,
          disabled: messages.length === 0 || busy || clearing,
          onSelect: onNewQuestion,
        },
        {
          value: 'export',
          label: 'Vie keskustelu',
          icon: <Download />,
          disabled: messages.length === 0,
          onSelect: onExport,
        },
        {
          value: 'reset',
          label: 'Nollaa keskustelu',
          icon: <RotateCcw />,
          disabled: messages.length === 0 || busy || clearing,
          onSelect: onReset,
        },
        {
          value: 'delete',
          label: 'Poista peli',
          icon: <Trash2 />,
          danger: true,
          disabled: deleting,
          onSelect: onDelete,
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
              <GameNotices game={game} onAddRules={() => onRulesOpen(true)} />
              <ChatThread
                messages={messages}
                pending={pending}
                canAsk={ready}
                sourceHref={sourceHref}
                onExample={question => void onAsk(question)}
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
                  onClick={onDismissAsked}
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
            onChange={onText}
            onAsk={() => void onAsk()}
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
        onOpenChange={onRulesOpen}
        onAdd={onAdd}
        onRemove={onRemove}
        onChange={onChange}
        onReprocess={onReprocess}
      >
        <IconSettings
          gameId={id}
          iconVersion={game?.iconVersion}
          onChanged={onIconChanged}
          onError={onIconError}
        />
      </RulesBooks>
    </AppShell>
  );
}
