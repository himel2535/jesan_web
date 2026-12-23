'use client';

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

/**
 * Carries the current page's heading from the page body up to the topbar, where it shows as a
 * badge beside the business name (the page body no longer repeats it). A page registers its title
 * with `useRegisterPageTitle` (via <PageHeader>); the topbar reads it with `usePageTitle`.
 *
 * The provider wraps the whole shell so the topbar and the page content (siblings) share it. The
 * title lives in client state: it is not part of the server HTML, so the badge fills in on hydration.
 */
interface PageTitleContextValue {
  title: string | null;
  setTitle: (title: string | null) => void;
}

const PageTitleContext = createContext<PageTitleContextValue | null>(null);

export function PageTitleProvider({ children }: { children: ReactNode }) {
  const [title, setTitle] = useState<string | null>(null);
  // `setTitle` from useState is stable; only re-create the value when the title changes.
  const value = useMemo(() => ({ title, setTitle }), [title]);
  return <PageTitleContext.Provider value={value}>{children}</PageTitleContext.Provider>;
}

/** The current page title for the topbar badge, or null when the page sets none. */
export function usePageTitle(): string | null {
  return useContext(PageTitleContext)?.title ?? null;
}

/**
 * Registers `title` as the current page title while the component is mounted, and clears it on
 * unmount so a page without its own title (e.g. a detail page) leaves the badge empty rather than
 * keeping the previous page's. Depends on the stable setter, so it runs only when `title` changes.
 */
export function useRegisterPageTitle(title: string): void {
  const setTitle = useContext(PageTitleContext)?.setTitle;
  useEffect(() => {
    if (!setTitle) return;
    setTitle(title);
    return () => setTitle(null);
  }, [setTitle, title]);
}
