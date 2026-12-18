'use client';

import { useLayoutEffect, useRef, useState } from 'react';

/** Where in history.state a page's entry keeps its id, given the first time a list is shown there */
const ENTRY_ID = 'fpList';
/** sessionStorage key prefix for a list's place, per history entry */
const STORE = 'fp-gallery-list:';

type Saved = { url: string; state: unknown; y: number };

const here = () => window.location.pathname + window.location.search;

function idOf(state: unknown): string | null {
  const id = state && typeof state === 'object' ? (state as Record<string, unknown>)[ENTRY_ID] : null;
  return typeof id === 'string' ? id : null;
}

/** The current history entry's id, giving it one when it has none yet */
function entryId(): string | null {
  const state: unknown = window.history.state;
  const id = idOf(state);
  if (id) return id;
  // Next's router keeps its own state in every entry: add to it, never in place of it
  if (!state || typeof state !== 'object') return null;
  const fresh = Math.random().toString(36).slice(2, 10);
  try {
    window.history.replaceState({ ...state, [ENTRY_ID]: fresh }, '');
  } catch {
    return null; // Safari refuses too many history changes in a short time: nothing is kept this time
  }
  return fresh;
}

function read(id: string): Saved | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORE + id) ?? 'null') as Saved | null;
    return saved && typeof saved.url === 'string' && typeof saved.y === 'number' ? saved : null;
  } catch {
    return null;
  }
}

function write(id: string, saved: Saved) {
  try {
    sessionStorage.setItem(STORE + id, JSON.stringify(saved));
  } catch {
    // Storage blocked or full: the list starts from the top next time, as before
  }
}

/** Scrolls without the site's smooth scrolling (scroll-smooth on <html>): the page is simply there */
function jumpTo(y: number) {
  const root = document.documentElement;
  const behavior = root.style.scrollBehavior;
  root.style.scrollBehavior = 'auto';
  // Chrome only takes the new scroll behaviour into account after a layout (as Next.js does it too)
  root.getClientRects();
  window.scrollTo(0, y);
  root.style.scrollBehavior = behavior;
}

/**
 * Keeps a list's place for when the customer comes back to it with Back (or Forward, or a reload): what `state`
 * holds (search text, how many "Show more" has shown) and the scroll position. It is saved in sessionStorage when
 * the list goes away (another page opens, the tab is hidden or closed), per history entry and its address, and put
 * back only when that entry is shown again: a link to the same page starts at the top, as usual.
 * `name` tells the page's lists apart. `restore` gets the saved state back (check it: it may come from an older
 * version of the site). `ready` tells when the list shows what the address asks for (?type, ?sort), so the scroll
 * position lands on the same photos.
 */
export function useListMemory<S>(name: string, state: S, restore: (saved: Partial<S>) => void, ready = true) {
  const latest = useRef({ state, restore });
  // This entry and its address, as of the list's last render (by the time it unmounts, both are the next page's)
  const entry = useRef<{ id: string; url: string } | null>(null);
  // The scroll position the last time the address was the list's own. After Back to the page before, the browser
  // has already scrolled for that page by the time the list goes away, so the list's position is taken from here.
  const lastY = useRef(0);
  // The entry's id when it already had one as the list mounted (the customer has been here before); null when not
  const cameBack = useRef<string | null | undefined>(undefined);
  const [scrollTarget, setScrollTarget] = useState<number | null>(null);

  useLayoutEffect(() => {
    latest.current = { state, restore };
    if (cameBack.current === undefined) {
      const id = idOf(window.history.state);
      cameBack.current = id && `${id}:${name}`;
    }
    const id = entryId();
    entry.current = id ? { id: `${id}:${name}`, url: here() } : null;
  });

  useLayoutEffect(() => {
    const onScroll = () => {
      if (entry.current?.url === here()) lastY.current = window.scrollY;
    };
    // A layout effect, so on the way to another page this still runs before that page replaces this one and
    // scrolls to its top
    const save = () => {
      const { current } = entry;
      // Not while the place saved for this entry is still to be put back: it is still the right one. (In
      // development React also unmounts and remounts each new list once, before the address has been read.)
      if (!current || cameBack.current) return;
      const y = current.url === here() ? window.scrollY : lastY.current;
      write(current.id, { url: current.url, state: latest.current.state, y });
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') save();
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pagehide', save);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pagehide', save);
      document.removeEventListener('visibilitychange', onVisibility);
      save();
    };
  }, []);

  useLayoutEffect(() => {
    if (!ready || !cameBack.current) return;
    const saved = read(cameBack.current);
    cameBack.current = null;
    if (!saved || saved.url !== here()) return;
    latest.current.restore((saved.state ?? {}) as Partial<S>);
    setScrollTarget(saved.y);
  }, [ready]);

  // After the restored list has rendered, before the browser paints
  useLayoutEffect(() => {
    if (scrollTarget === null) return;
    jumpTo(scrollTarget);
    lastY.current = window.scrollY;
  }, [scrollTarget]);
}
