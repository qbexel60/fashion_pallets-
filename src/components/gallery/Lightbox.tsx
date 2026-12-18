'use client';

import { useEffect, useRef } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useBackToClose } from '@/hooks/useBackToClose';
import { KIND_LABEL, formatDate, productHref, type GalleryKind, type GalleryPhoto } from '@/lib/gallery-shared';

export type LightboxItem = { photo: GalleryPhoto; kind: GalleryKind };

/** A swipe moves to another photo when it goes this far sideways (px), more sideways than down */
const SWIPE = 50;

/** True while the page is pinch-zoomed in, e.g. to read a review: then a sideways drag moves around the photo */
const zoomedIn = () => (window.visualViewport?.scale ?? 1) > 1.01;

/** Full-screen photo viewer: arrows, swipe and keyboard to move; Esc, Back or a tap beside the photo to close. */
export default function Lightbox({
  items,
  index,
  onIndex,
  onClose,
  names,
  linkProducts = true,
}: {
  items: LightboxItem[];
  index: number;
  onIndex: (index: number) => void;
  onClose: () => void;
  names: Record<string, string>;
  /** Show a link to each product in the photo (off on the product's own page) */
  linkProducts?: boolean;
}) {
  const root = useRef<HTMLDivElement>(null);
  // Where a one-finger touch started; null for pinches and touches on a zoomed-in page
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const { photo, kind } = items[index];
  const count = items.length;
  const go = (step: number) => onIndex((index + step + count) % count);

  // The phone's Back button closes the viewer instead of leaving the page
  useBackToClose(true, onClose);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') onIndex((index + 1) % count);
      else if (e.key === 'ArrowLeft') onIndex((index - 1 + count) % count);
      else if (e.key === 'Tab') {
        // Tab and Shift+Tab go round the viewer's own buttons and links, never to the page behind it
        const box = root.current;
        if (!box) return;
        const targets = Array.from(box.querySelectorAll<HTMLElement>('a[href], button:not([disabled])')).filter(
          (el) => el.getClientRects().length > 0,
        );
        const first = targets[0];
        const last = targets[targets.length - 1];
        const active = document.activeElement;
        const inside = active !== box && active instanceof Node && box.contains(active);
        if (!first) e.preventDefault();
        else if (!inside || active === (e.shiftKey ? first : last)) {
          e.preventDefault();
          (e.shiftKey ? last : first).focus();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index, count, onIndex, onClose]);

  // No page scrolling behind the viewer. A sideways swipe here moves to another photo, so the browser must not also
  // take it as its own swipe back (Chrome on touch screens), which would close the viewer (useBackToClose).
  // Pinch-zoom still works.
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

  // Keyboard focus moves into the viewer (so Enter or Space can't press the photo behind it), and back to the
  // photo that opened it when it closes. The viewer itself takes it: no button shows a focus ring after a tap.
  useEffect(() => {
    const opener = document.activeElement;
    root.current?.focus({ preventScroll: true });
    return () => {
      if (opener instanceof HTMLElement && opener !== document.body && opener.isConnected) {
        opener.focus({ preventScroll: true });
      }
    };
  }, []);

  // Load the neighbours so moving feels instant
  useEffect(() => {
    for (const step of [1, -1]) {
      const next = items[(index + step + count) % count];
      if (next) new window.Image().src = next.photo.url;
    }
  }, [index, count, items]);

  const productIds = (photo.products ?? []).filter((id) => names[id]);

  return (
    <div
      ref={root}
      role="dialog"
      aria-modal="true"
      aria-label={KIND_LABEL[kind]}
      tabIndex={-1}
      className="fixed inset-0 z-[7000] flex flex-col bg-black/95 font-sans outline-none backdrop-blur-md animate-in fade-in duration-200"
      // Only a one-finger swipe on a page that isn't zoomed in moves to another photo: pinching to zoom into a
      // photo, or moving around a zoomed one, leaves it where it is
      onTouchStart={(e) => {
        const touch = e.touches[0];
        swipe.current = e.touches.length === 1 && !zoomedIn() ? { x: touch.clientX, y: touch.clientY } : null;
      }}
      onTouchMove={(e) => {
        if (e.touches.length > 1) swipe.current = null;
      }}
      onTouchCancel={() => {
        swipe.current = null;
      }}
      onTouchEnd={(e) => {
        const start = swipe.current;
        swipe.current = null;
        if (!start || e.touches.length > 0 || zoomedIn()) return;
        const touch = e.changedTouches[0];
        const dx = touch.clientX - start.x;
        const dy = touch.clientY - start.y;
        if (Math.abs(dx) > SWIPE && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? 1 : -1);
      }}
    >
      <div className="flex items-center justify-between px-4 py-2 text-sm tabular-nums text-white/55">
        <span>
          {index + 1} / {count}
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="-mr-1 grid h-11 w-11 place-items-center rounded-full text-white/80 transition hover:bg-white/10 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Sized by this box, not by the screen's height (dvh), so tall photos fit on older phones too */}
      <div
        className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden px-3 sm:px-20"
        onClick={onClose}
      >
        <Image
          key={photo.url}
          src={photo.url}
          width={photo.width}
          height={photo.height}
          alt={productIds.map((id) => names[id]).join(', ') || KIND_LABEL[kind]}
          unoptimized
          priority
          onClick={(e) => e.stopPropagation()}
          className="h-auto max-h-full w-auto max-w-full rounded-xl object-contain animate-in fade-in zoom-in-[0.98] duration-300"
        />
        {count > 1 && (
          <>
            <button
              type="button"
              aria-label="Previous photo"
              onClick={(e) => {
                e.stopPropagation();
                go(-1);
              }}
              className="absolute left-4 top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20 sm:flex"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              aria-label="Next photo"
              onClick={(e) => {
                e.stopPropagation();
                go(1);
              }}
              className="absolute right-4 top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20 sm:flex"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </>
        )}
      </div>

      <div className="px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
        <div className="mx-auto flex max-w-xl flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl bg-white/[0.06] px-4 py-3 ring-1 ring-white/10">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] uppercase tracking-[0.14em] text-white/45">
              {KIND_LABEL[kind]}
              {photo.date && ` · ${formatDate(photo.date)}`}
            </p>
            <p className="mt-0.5 truncate text-sm font-medium text-white">
              {productIds.length ? productIds.map((id) => names[id]).join(' + ') : 'Fashion Palette BD'}
            </p>
          </div>
          {linkProducts &&
            productIds.map((id) => (
              // replace: the product page takes the viewer's place in the history, so Back from it comes back to
              // the photos, not to a closed viewer that needs a second Back
              <Link
                key={id}
                href={productHref(id)}
                replace
                className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-xs font-semibold text-black transition hover:bg-white/85"
              >
                {productIds.length > 1 ? names[id] : 'View product'}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ))}
        </div>
      </div>
    </div>
  );
}
