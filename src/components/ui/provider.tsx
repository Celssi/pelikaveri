'use client';

import { ChakraProvider } from '@chakra-ui/react';
import { LazyMotion, domAnimation } from 'motion/react';
import { system } from '@/theme';
import { EmotionRegistry } from './emotion-registry';
import { ColorModeProvider, type ColorModeProviderProps } from './color-mode';

export function Provider(props: ColorModeProviderProps) {
  return (
    <EmotionRegistry>
      <LazyMotion features={domAnimation} strict>
        <ChakraProvider value={system}>
          <ColorModeProvider defaultTheme="system" enableSystem {...props} />
        </ChakraProvider>
      </LazyMotion>
    </EmotionRegistry>
  );
}
