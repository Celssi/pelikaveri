'use client';

import { useEffect } from 'react';
import { startPwaUpdates } from '@/lib/pwaUpdate';

export function PwaUpdater() {
  useEffect(() => {
    startPwaUpdates({
      prompt: 'Uusi versio on saatavilla. Haluatko päivittää sivun?',
    });
  }, []);

  return null;
}
