'use client';

import { useEffect } from 'react';
import { registerServiceWorker } from './register-sw';
import { InstallPrompt } from './install-prompt';

export function PwaProvider() {
  useEffect(() => {
    registerServiceWorker();
  }, []);

  return <InstallPrompt />;
}
