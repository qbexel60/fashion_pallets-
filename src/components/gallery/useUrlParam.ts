'use client';

import {
  Suspense,
  createElement,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactElement,
} from 'react';
import { useSearchParams } from 'next/navigation';

const subscribeToNothing = () => () => {};

/** True on the server and while React takes over the page's HTML in the browser (hydration); false after that. */
function useHydrating() {
  return useSyncExternalStore(
    subscribeToNothing,
    () => false,
    () => true,
  );
}

/** Hands the address's ?search part (without the "?") to `onRead`, now and every time it changes. Shows nothing. */
function ReadAddress({ onRead }: { onRead: (search: string) => void }) {
  // Next's router says when the address changes...
  const changed = useSearchParams().toString();
  // ...and the address bar says what it is now: a choice made just after the page loaded, before the router caught
  // up, is already there. Before the browser paints, so a page opened with ?type=shoes never shows every type first.
  useLayoutEffect(() => {
    onRead(new URLSearchParams(window.location.search).toString());
  }, [changed, onRead]);
  return null;
}

/** The choices kept in a gallery page's address (?type=shoes&sort=most-sold), for one list. */
export type Address = {
  /** The address's search params; none until it has been read */
  params: URLSearchParams;
  /** The address has been read, so the list shows what it asks for */
  read: boolean;
  /**
   * The list on screen is the one that stays: the address has been read, or the list came with the page's HTML
   * (built ahead, the same for every address), whose first photos the browser is loading anyway. Only then are
   * its first photos loaded ahead of the rest.
   */
  settled: boolean;
  /** Changes one choice in the address, without a new history entry; null removes it */
  set: (name: string, value: string | null) => void;
  /** Render this once, anywhere in the list: it reads the address */
  sync: ReactElement;
};

/**
 * The address's choices for one list. The gallery pages are built ahead as static pages, so the server can't
 * know them: the list starts with none, and `sync` reads the address in the browser and keeps up with every
 * later change to it (Back, Forward, a link to the same page). `sync` sits in its own Suspense boundary, which
 * leaves only it, not the list, out of the page's HTML.
 */
export function useAddress(): Address {
  const hydrating = useHydrating();
  // The list came with the page's HTML (rather than with a later move to this page)
  const [fromHtml] = useState(hydrating);
  const [search, setSearch] = useState<string | null>(null);
  const params = useMemo(() => new URLSearchParams(search ?? ''), [search]);
  // The address `set` asked for, until it is written to the browser's history; null when there is nothing to write
  const pending = useRef<string | null>(null);

  const set = useCallback((name: string, value: string | null) => {
    const url = new URL(pending.current ?? window.location.href);
    if (value === null) url.searchParams.delete(name);
    else url.searchParams.set(name, value);
    pending.current = url.href === window.location.href ? null : url.href;
    // Shown at once; the address follows right after this render (below)
    setSearch(url.searchParams.toString());
  }, []);

  // Written after the render, not in the tap itself: before rendering, React runs every effect the page still has
  // waiting, including the one where Next's router starts watching history changes. Right after the page loads, a
  // tap can come before that effect, and a write then would wipe the router's own state from the history entry
  // (Back to that entry would later show nothing).
  useLayoutEffect(() => {
    const url = pending.current;
    pending.current = null;
    if (url === null || url === window.location.href) return;
    try {
      // With a null state Next's router takes this as a change made outside it: it keeps its own state in the
      // entry and updates its address, so useSearchParams, its links, Back and Forward all agree.
      window.history.replaceState(null, '', url);
    } catch {
      // Safari refuses too many history changes in a short time: the list still shows the choice
    }
  });

  const sync = useMemo(
    () => createElement(Suspense, { fallback: null }, createElement(ReadAddress, { onRead: setSearch })),
    [],
  );

  const read = search !== null;
  return { params, read, settled: read || fromHtml, set, sync };
}

/** One choice kept in the address (?name=value), so it is still there after going back. Null when not set. */
export function useUrlParam<T extends string>(address: Address, name: string, allowed: readonly T[]) {
  const found = address.params.get(name);
  const value = allowed.includes(found as T) ? (found as T) : null;
  const change = (next: T | null) => address.set(name, next);
  return [value, change] as const;
}
