'use client';

import { useEffect } from 'react';

/**
 * While a full-screen overlay (the photo viewer, the video player) is open, the page behind it stays still: it does
 * not scroll, and a sideways swipe on the overlay is not also taken as Chrome's own swipe back (on touch screens, a
 * sideways swipe that nothing can scroll any further goes back in history), which would close the overlay through
 * useBackToClose. Pinch-zoom still works. Both are put back as they were however the overlay closes: Back, its close
 * button, Escape, or a link to another page.
 *
 * Use it inside an overlay component that is only mounted while open.
 */
export function usePageLock() {
  useEffect(() => {
    const { body, documentElement: html } = document;
    const overflow = body.style.overflow;
    const overscroll = html.style.overscrollBehaviorX;
    body.style.overflow = 'hidden';
    html.style.overscrollBehaviorX = 'none';
    return () => {
      body.style.overflow = overflow;
      html.style.overscrollBehaviorX = overscroll;
    };
  }, []);
}
