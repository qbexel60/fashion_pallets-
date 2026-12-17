'use client';

import { useEffect, useRef } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, ChevronLeft, ChevronRight, X } from 'lucide-react';
import {
  KIND_LABEL,
  formatDate,
  productHref,
  type GalleryKind,
  type GalleryPhoto,
} from '@/lib/gallery-shared';

export type LightboxItem = { photo: GalleryPhoto; kind: GalleryKind };

/** Full-screen photo viewer: arrows, swipe and keyboard to move, Esc to close. */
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
  const touchX = useRef<number | null>(null);
  const { photo, kind } = items[index];
  const count = items.length;
  const go = (step: number) => onIndex((index + step + count) % count);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') onIndex((index + 1) % count);
      if (e.key === 'ArrowLeft') onIndex((index - 1 + count) % count);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index, count, onIndex, onClose]);

  useEffect(() => {
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = overflow;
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
      role="dialog"
      aria-modal="true"
      aria-label={KIND_LABEL[kind]}
      className="fixed inset-0 z-[7000] flex flex-col bg-black/95 font-sans backdrop-blur-md animate-in fade-in duration-200"
      onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touchX.current === null) return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
        touchX.current = null;
      }}
    >
      <div className="flex items-center justify-between px-4 py-3 text-sm tabular-nums text-white/55">
        <span>
          {index + 1} / {count}
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="rounded-full p-2 text-white/80 transition hover:bg-white/10 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="relative flex min-h-0 flex-1 items-center justify-center px-3 sm:px-20" onClick={onClose}>
        <Image
          key={photo.url}
          src={photo.url}
          width={photo.width}
          height={photo.height}
          alt={productIds.map((id) => names[id]).join(', ') || KIND_LABEL[kind]}
          unoptimized
          priority
          onClick={(e) => e.stopPropagation()}
          className="h-auto max-h-[calc(100dvh-11rem)] w-auto max-w-full rounded-xl object-contain animate-in fade-in zoom-in-[0.98] duration-300"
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
              <Link
                key={id}
                href={productHref(id)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-xs font-semibold text-black transition hover:bg-white/85"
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
