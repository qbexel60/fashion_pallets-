'use client';

import { useEffect, useLayoutEffect, useRef } from 'react';

// How many overlay entries deep the given history state is (0 = the page itself).
function depthOf(state: unknown): number {
  const depth = (state as { fpOverlay?: unknown } | null)?.fpOverlay;
  return typeof depth === 'number' ? depth : 0;
}

/**
 * Lets the phone's Back button (or back gesture) close an overlay instead of leaving the page.
 *
 * While `open` is true the overlay owns one history entry on the same URL. Back closes only
 * the topmost overlay, so a photo opened from a product dialog closes before the dialog does.
 * When the overlay closes any other way (its close button, Escape, a tap outside), the entry
 * is removed again, so the next Back still goes where the customer expects.
 *
 * Use it in the component that decides whether the overlay is shown, or inside an overlay
 * component that is only mounted while open: `useBackToClose(true, onClose)`.
 */
export function useBackToClose(open: boolean, onClose: () => void) {
  const onCloseRef = useRef(onClose);
  useLayoutEffect(() => {
    onCloseRef.current = onClose;
  });

  // Depth of the history entry this overlay pushed, or 0 when it has none.
  const ownDepth = useRef(0);
  // A Back scheduled by the cleanup; a remount right away (React Strict Mode) reuses the entry instead.
  const pendingBack = useRef<number | null>(null);

  useEffect(() => {
    if (!open) return;

    if (pendingBack.current !== null && ownDepth.current && depthOf(window.history.state) === ownDepth.current) {
      window.clearTimeout(pendingBack.current);
      pendingBack.current = null;
    } else {
      const depth = depthOf(window.history.state) + 1;
      try {
        // Spreading the current state keeps Next.js's own router fields, so its router treats the
        // new entry as the same page.
        window.history.pushState({ ...window.history.state, fpOverlay: depth }, '');
        ownDepth.current = depth;
      } catch {
        // Safari throws after too many history calls in a short time. The overlay still works;
        // only Back will not close it.
        ownDepth.current = 0;
      }
    }
    const myDepth = ownDepth.current;

    const onPopState = (event: PopStateEvent) => {
      if (ownDepth.current && depthOf(event.state) < myDepth) {
        ownDepth.current = 0;
        onCloseRef.current();
      }
    };
    window.addEventListener('popstate', onPopState);

    return () => {
      window.removeEventListener('popstate', onPopState);
      if (!ownDepth.current) return; // Closed by Back: the entry is already gone.
      pendingBack.current = window.setTimeout(() => {
        pendingBack.current = null;
        // Only step back if our entry is still the current one. After a link inside the overlay
        // navigated away, the current entry belongs to the new page and must stay.
        if (ownDepth.current === myDepth && depthOf(window.history.state) === myDepth) window.history.back();
        ownDepth.current = 0;
      }, 0);
    };
  }, [open]);
}
