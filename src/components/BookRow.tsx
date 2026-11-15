'use client';

import {
  Box,
  Flex,
  IconButton,
  Input,
  SegmentGroup,
  Switch,
  Text,
} from '@chakra-ui/react';
import { Check, ChevronRight, FileText, Pencil, Trash2, X } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import type { BookSettings, RulePdf } from '@/components/RulesBooks';

const ROLES = [
  { value: 'base', label: 'Perussäännöt' },
  { value: 'expansion', label: 'Lisäosa' },
];

function pdfStatus(pdf: RulePdf) {
  if (pdf.error) return pdf.error;
  if (pdf.status === 'ready') {
    return pdf.pageCount === 1 ? '1 sivu' : `${pdf.pageCount} sivua`;
  }
  if (pdf.status === 'processing') return 'Luetaan';
  return 'Odottaa';
}

function RenameForm({
  name,
  onSave,
  onCancel,
}: {
  name: string;
  onSave: (name: string) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState(name);
  const clean = draft.trim();
  return (
    <Flex
      as="form"
      data-renaming=""
      align="center"
      gap={1}
      ps={4}
      pe={1}
      py={2}
      minH="56px"
      onSubmit={event => {
        event.preventDefault();
        if (clean) onSave(clean);
      }}
    >
      <Input
        value={draft}
        onChange={event => setDraft(event.target.value)}
        onKeyDown={event => {
          if (event.key === 'Escape') onCancel();
        }}
        onFocus={event => event.target.select()}
        aria-label="Kirjan nimi"
        maxLength={80}
        autoFocus
        size="sm"
        borderRadius="lg"
        bg="bg.field"
      />
      <IconButton
        type="submit"
        variant="ghost"
        size="lg"
        borderRadius="full"
        aria-label="Tallenna nimi"
        disabled={!clean}
        flexShrink={0}
      >
        <Check />
      </IconButton>
      <IconButton
        variant="ghost"
        size="lg"
        borderRadius="full"
        aria-label="Peruuta"
        flexShrink={0}
        onClick={onCancel}
      >
        <X />
      </IconButton>
    </Flex>
  );
}

/** One rule book: open, rename, set its role, switch an expansion on or off. */
export function BookRow({
  gameId,
  pdf,
  first,
  locked,
  onRemove,
  onChange,
}: {
  gameId: string;
  pdf: RulePdf;
  first: boolean;
  locked: boolean;
  onRemove: (pdf: RulePdf) => void;
  onChange: (pdf: RulePdf, settings: BookSettings) => void;
}) {
  const expansion = pdf.role === 'expansion';
  const off = expansion && !pdf.active;
  const [renaming, setRenaming] = useState(false);
  return (
    <Box borderTopWidth={first ? 0 : '1px'} borderColor="line" pb={3}>
      {renaming ? (
        <RenameForm
          name={pdf.name}
          onCancel={() => setRenaming(false)}
          onSave={name => {
            setRenaming(false);
            if (name !== pdf.name) onChange(pdf, { name });
          }}
        />
      ) : (
        <Flex align="center" gap={1} pe={1} pt={1}>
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
            opacity={off ? 0.6 : 1}
            _hover={{ bg: 'bg.wash' }}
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
                bg="accent.subtle"
                color="accent.fg"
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
                <Text fontSize="xs" color={pdf.error ? 'fg.error' : 'fg.muted'}>
                  {pdfStatus(pdf)}
                  {off && ' · ei mukana'}
                </Text>
              </Box>
              <ChevronRight
                size={18}
                color="var(--chakra-colors-fg-subtle)"
                style={{ flexShrink: 0 }}
              />
            </Link>
          </Flex>
          <IconButton
            variant="ghost"
            size="lg"
            borderRadius="full"
            aria-label={`Nimeä uudelleen ${pdf.name}`}
            flexShrink={0}
            disabled={locked}
            onClick={() => setRenaming(true)}
          >
            <Pencil />
          </IconButton>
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
      )}
      <Flex align="center" justify="space-between" gap={3} ps={4} pe={4}>
        <SegmentGroup.Root
          size="sm"
          value={pdf.role}
          disabled={locked}
          aria-label={`${pdf.name}: rooli`}
          onValueChange={details => {
            if (details.value === 'base' || details.value === 'expansion') {
              onChange(pdf, { role: details.value });
            }
          }}
        >
          <SegmentGroup.Indicator />
          <SegmentGroup.Items items={ROLES} />
        </SegmentGroup.Root>
        {expansion && (
          <Switch.Root
            size="sm"
            colorPalette="purple"
            checked={pdf.active}
            disabled={locked}
            onCheckedChange={details =>
              onChange(pdf, { active: details.checked })
            }
          >
            <Switch.HiddenInput />
            <Switch.Label fontSize="sm">Mukana</Switch.Label>
            <Switch.Control />
          </Switch.Root>
        )}
      </Flex>
    </Box>
  );
}
