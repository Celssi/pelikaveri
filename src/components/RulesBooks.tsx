'use client';

import { Box, Button, Text, VStack } from '@chakra-ui/react';
import { PdfPicker } from '@/components/PdfPicker';

export type RulePdf = {
  id: string;
  name: string;
  pageCount: number;
  status: string;
  error: string | null;
};

export function RulesBooks({
  gameId,
  pdfs,
  locked,
  reprocessing,
  onAdd,
  onRemove,
  onReprocess,
}: {
  gameId: string;
  pdfs: RulePdf[];
  locked: boolean;
  reprocessing: boolean;
  onAdd: (files: File[]) => void;
  onRemove: (pdf: RulePdf) => void;
  onReprocess: () => void;
}) {
  return (
    <Box
      as="details"
      className="rules-panel"
      bg="bg.panel"
      borderWidth="1px"
      borderColor="blackAlpha.100"
      borderRadius="2xl"
      px={4}
      py={3}
    >
      <Box
        as="summary"
        fontWeight="semibold"
        minH="44px"
        display="flex"
        alignItems="center"
      >
        Sääntökirjat
      </Box>
      <VStack align="stretch" gap={2} pt={2}>
        {pdfs.length === 0 && (
          <Text color="gray.600" fontSize="sm">
            Ei sääntökirjoja.
          </Text>
        )}
        {pdfs.map(pdf => (
          <Box
            key={pdf.id}
            display="flex"
            alignItems="center"
            justifyContent="space-between"
            gap={3}
            py={1}
          >
            <Box minW={0}>
              <Text fontWeight="medium" lineClamp={2}>
                {pdf.name}
              </Text>
              <Text fontSize="sm" color={pdf.error ? 'red.700' : 'gray.600'}>
                {pdf.status === 'ready'
                  ? `${pdf.pageCount} sivua`
                  : pdf.error || 'Odottaa'}
              </Text>
            </Box>
            <Button
              size="sm"
              variant="ghost"
              colorPalette="red"
              minH="44px"
              flexShrink={0}
              disabled={locked}
              onClick={() => onRemove(pdf)}
            >
              Poista
            </Button>
          </Box>
        ))}
        {pdfs.length > 0 && (
          <Button
            variant="outline"
            minH="44px"
            borderRadius="xl"
            disabled={locked}
            loading={reprocessing}
            loadingText="Luetaan..."
            onClick={onReprocess}
          >
            Käsittele uudelleen
          </Button>
        )}
        <PdfPicker
          id={`game-pdfs-${gameId}`}
          multiple
          disabled={locked}
          onFiles={onAdd}
        />
      </VStack>
    </Box>
  );
}
