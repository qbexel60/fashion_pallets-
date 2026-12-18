'use client';

import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';

// Overlays shown on top of each other (a photo over the product dialog) share one scroll lock.
let scrollLocks = 0;
let savedStyle: { overflow: string; gutter: string } | null = null;

/** Keeps the page behind an open overlay (menu, cart, product dialog) from scrolling. */
export function useScrollLock(active: boolean) {
  useEffect(() => {
    if (!active) return;
    const { body, documentElement: root } = document;
    if (scrollLocks++ === 0) {
      savedStyle = { overflow: body.style.overflow, gutter: root.style.getPropertyValue('scrollbar-gutter') };
      // Keep the scrollbar's space, so the page and the floating buttons don't jump sideways on desktop.
      if (window.innerWidth > root.clientWidth) root.style.setProperty('scrollbar-gutter', 'stable');
      body.style.overflow = 'hidden';
    }
    return () => {
      if (--scrollLocks > 0 || !savedStyle) return;
      body.style.overflow = savedStyle.overflow;
      root.style.setProperty('scrollbar-gutter', savedStyle.gutter);
      savedStyle = null;
    };
  }, [active]);
}

/** Calls `onEscape` when the Escape key is pressed while `active`. */
export function useEscapeKey(active: boolean, onEscape: () => void) {
  const handler = useRef(onEscape);
  useLayoutEffect(() => {
    handler.current = onEscape;
  });

  useEffect(() => {
    if (!active) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault();
      handler.current();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [active]);
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * While `active`, moves keyboard focus into the overlay `ref` (unless it is already inside) and keeps
 * Tab and Shift+Tab inside it. With `restoreFocus`, focus goes back to where it was (usually the button
 * that opened the overlay) when it closes.
 */
export function useFocusTrap(ref: RefObject<HTMLElement | null>, active: boolean, restoreFocus = true) {
  useEffect(() => {
    const node = ref.current;
    if (!active || !node) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (!node.contains(document.activeElement)) node.focus({ preventScroll: true });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;
      const items = Array.from(node.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (item) => item.getClientRects().length > 0,
      );
      if (items.length === 0) {
        event.preventDefault();
        node.focus({ preventScroll: true });
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const current = document.activeElement;
      const inside = current instanceof Node && node.contains(current);
      const leaving = event.shiftKey ? !inside || current === first || current === node : !inside || current === last;
      if (leaving) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      if (restoreFocus && previous?.isConnected && !node.contains(previous)) previous.focus({ preventScroll: true });
    };
  }, [ref, active, restoreFocus]);
}

/** When the component unmounts, gives focus back to the element that had it when it mounted. */
export function useRestoreFocus() {
  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    return () => {
      if (previous?.isConnected) previous.focus({ preventScroll: true });
    };
  }, []);
}
