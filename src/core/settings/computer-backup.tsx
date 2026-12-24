'use client';

import { Copy } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/core/ui/button';
import { Modal } from '@/core/ui/modal';

/** Where jesan-api publishes the program (its README, "কম্পিউটারে নিজে থেকে ব্যাকআপ"). */
const RELEASE = 'https://github.com/himel2535/jesan_api/releases/download/pc-backup';
const SYSTEMS = {
  windows: { name: 'Windows', command: `irm ${RELEASE}/install.ps1 | iex` },
  mac: { name: 'Mac', command: `curl -fsSL ${RELEASE}/install.sh | bash` },
} as const;
type System = keyof typeof SYSTEMS;

/** How to install the program that saves a backup every day on the owner's own computer. */
export function ComputerBackupDialog({ onClose }: { onClose: () => void }) {
  const t = useTranslations('settings.backup');
  // Most likely the computer in front of the owner; opened by a click, so only in a browser.
  const [system, setSystem] = useState<System>(() =>
    /Macintosh/.test(navigator.userAgent) ? 'mac' : 'windows',
  );
  const [copied, setCopied] = useState<'copied' | 'copyFailed' | null>(null);
  const { command } = SYSTEMS[system];

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(command);
      setCopied('copied');
    } catch {
      setCopied('copyFailed');
    }
  };

  return (
    <Modal open onClose={onClose} title={t('setupTitle')}>
      <div className="space-y-3 text-sm">
        <p className="text-fg-muted">{t('setupIntro')}</p>
        <div role="group" aria-label={t('setupChoose')} className="flex gap-2">
          {(Object.keys(SYSTEMS) as System[]).map((key) => (
            <Button
              key={key}
              variant={key === system ? 'primary' : 'secondary'}
              aria-pressed={key === system}
              onClick={() => {
                setSystem(key);
                setCopied(null);
              }}
            >
              {SYSTEMS[key].name}
            </Button>
          ))}
        </div>
        <ol className="list-decimal space-y-2 pl-5">
          <li>{t(system === 'mac' ? 'setupOpenMac' : 'setupOpenWindows')}</li>
          <li>
            {t('setupPaste')}
            <div className="mt-1.5 flex items-center gap-2">
              <code
                lang="en"
                className="min-w-0 flex-1 rounded-lg border border-border px-2 py-1.5 text-xs break-all select-all"
              >
                {command}
              </code>
              <Button variant="secondary" onClick={copy}>
                <Copy aria-hidden className="size-4" />
                {t('copy')}
              </Button>
            </div>
            <p role="status" className="min-h-5 text-fg-muted">
              {copied ? t(copied) : null}
            </p>
          </li>
          <li>{t('setupAddress')}</li>
          <li>{t('setupTime')}</li>
        </ol>
        <ul className="list-disc space-y-1 pl-5 text-fg-muted">
          <li>{t('setupPointFolder')}</li>
          <li>{t('setupPointOff')}</li>
          <li>{t('setupPointSafe')}</li>
        </ul>
        <div className="flex justify-end">
          <Button variant="secondary" onClick={onClose}>
            {t('close')}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
