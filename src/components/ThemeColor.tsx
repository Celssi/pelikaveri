'use client';

import { useTheme } from 'next-themes';
import { useEffect } from 'react';

const COLORS = { light: '#faf6ee', dark: '#15131c' };

/**
 * Keeps the browser and phone status bar colour in step with the chosen
 * theme. The page's meta tags only follow the device setting on their own.
 */
export function ThemeColor() {
  const { resolvedTheme } = useTheme();
  useEffect(() => {
    if (resolvedTheme !== 'light' && resolvedTheme !== 'dark') return;
    for (const meta of document.querySelectorAll('meta[name="theme-color"]')) {
      meta.setAttribute('content', COLORS[resolvedTheme]);
    }
  }, [resolvedTheme]);
  return null;
}
