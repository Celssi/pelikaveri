import { createSystem, defaultConfig } from '@chakra-ui/react';

export const system = createSystem(defaultConfig, {
  theme: {
    tokens: {
      fonts: {
        heading: { value: `'Geist', sans-serif` },
        body: { value: `'Geist', sans-serif` },
      },
      colors: {
        bg: {
          canvas: { value: '#faf6ee' },
        },
      },
    },
    semanticTokens: {
      colors: {
        bg: {
          DEFAULT: { value: '#faf6ee' },
          subtle: { value: '#faf6ee' },
          panel: { value: '#fffdf9' },
        },
        purple: {
          solid: { value: '{colors.purple.800}' },
          fg: { value: '{colors.purple.800}' },
          focusRing: { value: '{colors.purple.800}' },
        },
      },
    },
  },
});
