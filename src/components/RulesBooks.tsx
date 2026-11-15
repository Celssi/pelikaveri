'use client';

import {
  Box,
  Button,
  CloseButton,
  Drawer,
  Flex,
  IconButton,
  Portal,
  Text,
  VStack,
} from '@chakra-ui/react';
import { ChevronRight, FileText, RefreshCw, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { PdfPicker } from '@/components/PdfPicker';

export type RulePdf = {
  id: string;
  name: string;
  pageCount: number;
  status: string;
  error: string | null;
};

function pdfStatus(pdf: RulePdf) {
  if (pdf.error) return pdf.error;
  if (pdf.status === 'ready') {
    return pdf.pageCount === 1 ? '1 sivu' : `${pdf.pageCount} sivua`;
  }
  if (pdf.status === 'processing') return 'Luetaan';
  return 'Odottaa';
}

export function RulesBooks({
  gameId,
  pdfs,
  open,
  locked,
  reprocessing,
  onOpenChange,
  onAdd,
  onRemove,
  onReprocess,
}: {
  gameId: string;
  pdfs: RulePdf[];
  open: boolean;
  locked: boolean;
  reprocessing: boolean;
  onOpenChange: (open: boolean) => void;
  onAdd: (files: File[]) => void;
  onRemove: (pdf: RulePdf) => void;
  onReprocess: () => void;
}) {
  return (
    <Drawer.Root
      open={open}
      onOpenChange={details => onOpenChange(details.open)}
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
                <Drawer.Description fontSize="sm" color="gray.600" mt={1}>
                  Vastaukset haetaan näistä PDF-tiedostoista. Avaa kirja
                  lukeaksesi sitä.
                </Drawer.Description>
              </Box>
            </Drawer.Header>
            <Drawer.Body>
              <VStack align="stretch" gap={4}>
                {pdfs.length === 0 ? (
                  <Text color="gray.600" fontSize="sm">
                    Pelillä ei ole vielä sääntökirjoja.
                  </Text>
                ) : (
                  <Box
                    bg="bg.panel"
                    borderWidth="1px"
                    borderColor="blackAlpha.100"
                    borderRadius="2xl"
                    overflow="hidden"
                  >
                    {pdfs.map((pdf, index) => (
                      <Flex
                        key={pdf.id}
                        align="center"
                        gap={1}
                        ps={0}
                        pe={1}
                        py={1}
                        borderTopWidth={index === 0 ? 0 : '1px'}
                        borderColor="blackAlpha.100"
                      >
                        <Flex
                          asChild
                          flex="1"
                          minW={0}
                          align="center"
                          gap={3}
                          ps={4}
                          py={2}
                          minH="56px"
                          borderRadius="xl"
                          _hover={{ bg: 'blackAlpha.50' }}
                        >
                          <Link
                            href={`/games/${gameId}/pdfs/${pdf.id}`}
                            aria-label={`Lue ${pdf.name}`}
                          >
                            <Flex
                              align="center"
                              justify="center"
                              boxSize="36px"
                              borderRadius="lg"
                              bg="purple.50"
                              color="purple.800"
                              flexShrink={0}
                            >
                              <FileText size={18} />
                            </Flex>
                            <Box flex="1" minW={0}>
                              <Text
                                fontWeight="medium"
                                fontSize="sm"
                                lineClamp={2}
                                wordBreak="break-word"
                              >
                                {pdf.name}
                              </Text>
                              <Text
                                fontSize="xs"
                                color={pdf.error ? 'red.700' : 'gray.600'}
                              >
                                {pdfStatus(pdf)}
                              </Text>
                            </Box>
                            <ChevronRight
                              size={18}
                              color="var(--chakra-colors-gray-500)"
                              style={{ flexShrink: 0 }}
                            />
                          </Link>
                        </Flex>
                        <IconButton
                          variant="ghost"
                          colorPalette="red"
                          size="lg"
                          borderRadius="full"
                          aria-label={`Poista ${pdf.name}`}
                          flexShrink={0}
                          disabled={locked}
                          onClick={() => onRemove(pdf)}
                        >
                          <Trash2 />
                        </IconButton>
                      </Flex>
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
                    <Text fontSize="xs" color="gray.600" mt={2}>
                      Lukee tekstin ja kuvien tekstin uudestaan. Hyödyllinen,
                      jos vastaukset eivät löydä jotain, mikä kirjassa on.
                    </Text>
                  </Box>
                )}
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
