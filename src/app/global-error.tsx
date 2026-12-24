'use client';

import texts from '../../messages/global-error.json';
import './globals.css';

/**
 * Shown when the root layout itself fails, so neither the locale nor the translation provider is
 * available. Both languages are shown, from a file with only these texts: this component is part of
 * every page's JavaScript, and `en.json` and `bn.json` here would send both of them whole (64 kB).
 */
export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="bn" data-theme="glass">
      <body className="flex min-h-dvh items-center justify-center bg-bg p-6 font-sans text-fg">
        <main className="max-w-md space-y-4 text-center">
          <h1 className="text-xl font-semibold">{texts.bn.title}</h1>
          <p lang="en" className="text-fg-muted">
            {texts.en.title}
          </p>
          <button
            type="button"
            onClick={reset}
            className="min-h-10 rounded-lg bg-primary px-4 text-sm font-medium text-primary-fg"
          >
            {texts.bn.retry} / {texts.en.retry}
          </button>
        </main>
      </body>
    </html>
  );
}
