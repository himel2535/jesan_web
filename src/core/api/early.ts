'use client';

import { useQueryClient, type QueryKey } from '@tanstack/react-query';
import { use, useEffect, useState } from 'react';

/**
 * Early answers: what the server already asked the API for while it was sending the page, so the
 * figures need not wait for the page's JavaScript. They are promises, so the page itself waits for
 * none of them. An answer is `null` when the request failed or was too slow: the browser then asks
 * itself, as it does for every later refresh.
 */

/** Answers a page already used. Going back shows the same page object again, by then outdated. */
const used = new WeakSet<object>();

/** The server's answers for the visit they were made for, and nothing on any later one. */
export function useEarly<T extends object>(early: T | undefined): T | undefined {
  const [current] = useState(() => (early && !used.has(early) ? early : undefined));
  useEffect(() => {
    if (current) used.add(current);
  }, [current]);
  return current;
}

/**
 * Query options that start `queryKey` from an early answer. Suspends until it is here, so the
 * caller must sit inside a `<Suspense>` whose fallback is its own loading frame: the server then
 * sends the finished HTML in the same response, readable before the JavaScript has run. What the
 * browser already holds for the key always wins, and nothing is suspended for it.
 */
export function useEarlyData<T>(
  queryKey: QueryKey,
  early: Promise<T | null> | undefined,
): { initialData?: T; initialDataUpdatedAt?: number } {
  const queryClient = useQueryClient();
  const [readAt] = useState(() => Date.now());
  if (!early || queryClient.getQueryData(queryKey) !== undefined) return {};
  const answer = use(early);
  return answer === null ? {} : { initialData: answer, initialDataUpdatedAt: readAt };
}
