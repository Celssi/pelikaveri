import { Box } from '@chakra-ui/react';

const TONE = {
  ready: { bg: 'accent.subtle', color: 'accent.fg', label: 'Valmis' },
  processing: { bg: 'bg.warning', color: 'fg.warning', label: 'Luetaan' },
  uploading: { bg: 'bg.wash', color: 'fg.muted', label: 'Odottaa' },
  error: { bg: 'bg.error', color: 'fg.error', label: 'Virhe' },
} as const;

export function StatusChip({ status }: { status: string }) {
  const tone = TONE[status as keyof typeof TONE] ?? {
    bg: 'bg.wash',
    color: 'fg.muted',
    label: status,
  };
  return (
    <Box
      as="span"
      display="inline-flex"
      alignItems="center"
      flexShrink={0}
      whiteSpace="nowrap"
      px={2}
      py={0.5}
      borderRadius="full"
      bg={tone.bg}
      color={tone.color}
      fontSize="xs"
      fontWeight="semibold"
      lineHeight="short"
    >
      {tone.label}
    </Box>
  );
}
