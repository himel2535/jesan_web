'use client';

import type { ReactNode } from 'react';
import { useRegisterPageTitle } from './page-title';

export interface PageHeaderProps {
  title: string;
  /**
   * Kept for callers' convenience, but no longer rendered: the one-line "… of {business}" blurb
   * that used to sit under the heading is intentionally dropped (owner request). The title itself
   * now lives in the topbar badge, not in the page body.
   */
  description?: string;
  actions?: ReactNode;
}

/**
 * Lifts the page's heading into the topbar badge (via `useRegisterPageTitle`) and keeps only the
 * page-level actions (e.g. "New …", print) in the body, right-aligned. Renders nothing visible
 * when a page has no actions.
 */
export function PageHeader({ title, actions }: PageHeaderProps) {
  useRegisterPageTitle(title);
  if (!actions) return null;
  return <div className="mb-3 flex flex-wrap items-center justify-end gap-2">{actions}</div>;
}
