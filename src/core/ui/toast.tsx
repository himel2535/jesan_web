'use client';

import { CheckCircle2 } from 'lucide-react';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ReactNode } from 'react';

const TOAST_MS = 6000;

interface ToastApi {
  /** Shows a short success message at the bottom of the screen; it hides itself. */
  success: (message: string) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

/** One toast at a time (a newer one replaces the older). The text is announced to screen readers. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const success = useCallback((text: string) => {
    clearTimeout(timer.current);
    setMessage(text);
    timer.current = setTimeout(() => setMessage(null), TOAST_MS);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);

  const api = useMemo(() => ({ success }), [success]);
  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex justify-center px-4"
      >
        {message ? (
          <p className="pointer-events-auto flex max-w-md items-center gap-2 rounded-card border border-border bg-surface px-4 py-3 text-sm font-medium text-fg shadow-card">
            <CheckCircle2 aria-hidden className="size-5 shrink-0 text-success" />
            {message}
          </p>
        ) : null}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) throw new Error('useToast needs a <ToastProvider>');
  return api;
}
