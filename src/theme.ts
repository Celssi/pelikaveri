import { createSystem, defaultConfig } from '@chakra-ui/react';

/** A colour for light mode and one for dark mode. */
const pair = (base: string, dark: string) => ({ value: { base, _dark: dark } });

export const system = createSystem(defaultConfig, {
  theme: {
    tokens: {
      fonts: {
        heading: { value: `'Geist', sans-serif` },
        body: { value: `'Geist', sans-serif` },
      },
    },
    semanticTokens: {
      colors: {
        bg: {
          DEFAULT: pair('#faf6ee', '#15131c'),
          subtle: pair('#faf6ee', '#15131c'),
          canvas: pair('#faf6ee', '#15131c'),
          panel: pair('#fffdf9', '#1e1b27'),
          /** Text inputs. */
          field: pair('{colors.white}', '#262230'),
          /** A light wash behind list rows and the PDF pages. */
          wash: pair('{colors.blackAlpha.50}', '{colors.whiteAlpha.50}'),
        },
        line: {
          DEFAULT: pair('{colors.blackAlpha.100}', '{colors.whiteAlpha.100}'),
          strong: pair('{colors.blackAlpha.200}', '{colors.whiteAlpha.200}'),
          faint: pair('{colors.blackAlpha.50}', '{colors.whiteAlpha.50}'),
        },
        accent: {
          /** Text and icons on light accent backgrounds. */
          fg: pair('{colors.purple.800}', '{colors.purple.200}'),
          /** Spinners, icons and progress. */
          emphasis: pair('{colors.purple.700}', '{colors.purple.300}'),
          subtle: pair('{colors.purple.50}', 'rgba(168, 85, 247, 0.12)'),
          soft: pair('{colors.purple.100}', 'rgba(168, 85, 247, 0.22)'),
          border: pair('{colors.purple.200}', '{colors.purple.700}'),
          focus: pair('{colors.purple.400}', '{colors.purple.400}'),
          bar: pair('{colors.purple.600}', '{colors.purple.400}'),
          /** The user's own chat bubbles. */
          bubble: pair('{colors.purple.800}', '{colors.purple.700}'),
        },
        purple: {
          solid: pair('{colors.purple.800}', '{colors.purple.600}'),
          fg: pair('{colors.purple.800}', '{colors.purple.300}'),
          focusRing: pair('{colors.purple.800}', '{colors.purple.400}'),
        },
      },
    },
  },
});
