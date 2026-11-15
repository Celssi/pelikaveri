import { Box } from '@chakra-ui/react';

const TONE = {
  ready: { bg: 'purple.50', color: 'purple.800', label: 'Valmis' },
  processing: { bg: 'orange.50', color: 'orange.800', label: 'Luetaan' },
  uploading: { bg: 'blackAlpha.50', color: 'gray.700', label: 'Odottaa' },
  error: { bg: 'red.50', color: 'red.700', label: 'Virhe' },
} as const;

export function StatusChip({ status }: { status: string }) {
  const tone = TONE[status as keyof typeof TONE] ?? {
    bg: 'blackAlpha.50',
    color: 'gray.700',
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
