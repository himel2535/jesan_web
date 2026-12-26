'use client';

import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/core/ui/button';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISS_KEY = 'jesan-pwa-dismiss';
const DISMISS_DAYS = 14;

function wasDismissedRecently(): boolean {
  try {
    const ts = localStorage.getItem(DISMISS_KEY);
    if (!ts) return false;
    return Date.now() - Number(ts) < DISMISS_DAYS * 86_400_000;
  } catch {
    return false;
  }
}

export function InstallPrompt() {
  const t = useTranslations('pwa');
  const [show, setShow] = useState(false);
  const deferredPrompt = useRef<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    if (wasDismissedRecently()) return;

    const handler = (e: Event) => {
      e.preventDefault();
      deferredPrompt.current = e as BeforeInstallPromptEvent;
      setShow(true);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstall = useCallback(async () => {
    const prompt = deferredPrompt.current;
    if (!prompt) return;
    await prompt.prompt();
    await prompt.userChoice;
    deferredPrompt.current = null;
    setShow(false);
  }, []);

  const handleDismiss = useCallback(() => {
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // Storage unavailable — banner won't reappear this session anyway.
    }
    deferredPrompt.current = null;
    setShow(false);
  }, []);

  if (!show) return null;

  return (
    <div
      role="dialog"
      aria-label={t('installTitle')}
      className="fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-md items-center gap-4 rounded-2xl border border-border bg-surface p-4 shadow-card sm:inset-x-auto sm:right-4 sm:left-auto sm:w-96"
    >
      <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary">
        {/* eslint-disable-next-line @next/next/no-img-element -- Static 28px icon, Image optimization is unnecessary. */}
        <img src="/icons/icon-192x192.png" alt="" className="size-7 rounded-md" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{t('installTitle')}</p>
        <p className="text-xs text-fg-muted">{t('installDescription')}</p>
      </div>
      <div className="flex shrink-0 flex-col gap-1.5">
        <Button size="md" onClick={handleInstall} className="!min-h-8 !px-3 !text-xs">
          {t('installButton')}
        </Button>
        <button
          type="button"
          onClick={handleDismiss}
          className="min-h-8 text-xs text-fg-muted hover:text-fg"
        >
          {t('dismissButton')}
        </button>
      </div>
    </div>
  );
}
