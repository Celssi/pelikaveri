'use client';

import {
  Box,
  Button,
  CloseButton,
  Drawer,
  Portal,
  Text,
  VStack,
} from '@chakra-ui/react';
import { RefreshCw } from 'lucide-react';
import type { ReactNode } from 'react';
import { BookRow } from '@/components/BookRow';
import { PdfPicker } from '@/components/PdfPicker';

export type RulePdf = {
  id: string;
  name: string;
  pageCount: number;
  status: string;
  error: string | null;
  role: 'base' | 'expansion';
  active: boolean;
};

export type BookSettings = {
  name?: string;
  role?: RulePdf['role'];
  active?: boolean;
};

export function RulesBooks({
  gameId,
  pdfs,
  open,
  locked,
  reprocessing,
  onOpenChange,
  onAdd,
  onRemove,
  onChange,
  onReprocess,
  children,
}: {
  gameId: string;
  pdfs: RulePdf[];
  open: boolean;
  locked: boolean;
  reprocessing: boolean;
  onOpenChange: (open: boolean) => void;
  onAdd: (files: File[]) => void;
  onRemove: (pdf: RulePdf) => void;
  onChange: (pdf: RulePdf, settings: BookSettings) => void;
  onReprocess: () => void;
  /** Extra settings shown under the books, such as the game icon. */
  children?: ReactNode;
}) {
  return (
    <Drawer.Root
      open={open}
      onOpenChange={details => onOpenChange(details.open)}
      onEscapeKeyDown={event => {
        // Escape in a rename field cancels the rename, not the whole drawer.
        const target = event.target as HTMLElement | null;
        if (target?.closest('[data-renaming]')) event.preventDefault();
      }}
      placement={{ base: 'bottom', md: 'end' }}
      size={{ base: 'full', md: 'sm' }}
    >
      <Portal>
        <Drawer.Backdrop />
        <Drawer.Positioner>
          <Drawer.Content
            bg="bg.canvas"
            maxH={{ base: '88dvh', md: 'none' }}
            h={{ base: 'auto', md: 'full' }}
            borderTopRadius={{ base: '2xl', md: 0 }}
            pb="env(safe-area-inset-bottom)"
          >
            <Drawer.Header pe={14}>
              <Box>
                <Drawer.Title>Sääntökirjat</Drawer.Title>
                <Drawer.Description fontSize="sm" color="fg.muted" mt={1}>
                  Perussäännöt ovat aina mukana. Valitse, mitkä lisäosat ovat
                  käytössä tässä pelissä. Avaa kirja lukeaksesi sitä.
                </Drawer.Description>
              </Box>
            </Drawer.Header>
            <Drawer.Body>
              <VStack align="stretch" gap={4}>
                {pdfs.length === 0 ? (
                  <Text color="fg.muted" fontSize="sm">
                    Pelillä ei ole vielä sääntökirjoja.
                  </Text>
                ) : (
                  <Box
                    bg="bg.panel"
                    borderWidth="1px"
                    borderColor="line"
                    borderRadius="2xl"
                    overflow="hidden"
                  >
                    {pdfs.map((pdf, index) => (
                      <BookRow
                        key={pdf.id}
                        gameId={gameId}
                        pdf={pdf}
                        first={index === 0}
                        locked={locked}
                        onRemove={onRemove}
                        onChange={onChange}
                      />
                    ))}
                  </Box>
                )}
                <PdfPicker
                  id={`game-pdfs-${gameId}`}
                  label="Lisää PDF-tiedostoja"
                  multiple
                  disabled={locked}
                  onFiles={onAdd}
                />
                {pdfs.length > 0 && (
                  <Box>
                    <Button
                      variant="outline"
                      minH="44px"
                      w="full"
                      borderRadius="xl"
                      bg="bg.panel"
                      disabled={locked}
                      loading={reprocessing}
                      loadingText="Luetaan..."
                      onClick={onReprocess}
                    >
                      <RefreshCw />
                      Käsittele uudelleen
                    </Button>
                    <Text fontSize="xs" color="fg.muted" mt={2}>
                      Lukee tekstin ja kuvien tekstin uudestaan. Hyödyllinen,
                      jos vastaukset eivät löydä jotain, mikä kirjassa on.
                    </Text>
                  </Box>
                )}
                {children}
              </VStack>
            </Drawer.Body>
            <Drawer.CloseTrigger asChild top={3} insetEnd={3}>
              <CloseButton size="lg" borderRadius="full" aria-label="Sulje" />
            </Drawer.CloseTrigger>
          </Drawer.Content>
        </Drawer.Positioner>
      </Portal>
    </Drawer.Root>
  );
}
