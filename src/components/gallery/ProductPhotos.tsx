'use client';

import { useMemo, useState } from 'react';
import FadeImage from './FadeImage';
import Lightbox, { type LightboxItem } from './Lightbox';
import { KIND_LABEL, type GalleryKind, type GalleryPhoto } from '@/lib/gallery-shared';
import { cn } from '@/lib/utils';

/** A product's pre-order photos, real pictures and reviews, all in one viewer. */
export default function ProductPhotos({
  name,
  names,
  sections,
}: {
  name: string;
  names: Record<string, string>;
  sections: { kind: GalleryKind; title: string; photos: GalleryPhoto[] }[];
}) {
  const [open, setOpen] = useState<number | null>(null);

  const items = useMemo<LightboxItem[]>(
    () => sections.flatMap((s) => s.photos.map((photo) => ({ photo, kind: s.kind }))),
    [sections],
  );

  // Where each section starts in the viewer's list
  const starts = sections.map((_, i) => sections.slice(0, i).reduce((n, s) => n + s.photos.length, 0));

  return (
    <div className="space-y-14">
      {sections.map((section, sectionIndex) => {
        const start = starts[sectionIndex];
        if (!section.photos.length) return null;
        const square = section.kind === 'preOrdered';
        return (
          <section key={section.kind}>
            <h2 className="mb-5 flex items-baseline gap-3 font-sans text-lg font-semibold text-white">
              {section.title}
              <span className="text-sm font-normal text-white/40">{section.photos.length}</span>
            </h2>
            <div
              className={cn(
                square
                  ? 'grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4'
                  : 'columns-2 gap-3 sm:columns-3 sm:gap-4 lg:columns-4',
              )}
            >
              {section.photos.map((photo, i) => (
                <button
                  key={photo.url}
                  type="button"
                  onClick={() => setOpen(start + i)}
                  className={cn(
                    'group relative block w-full overflow-hidden rounded-2xl bg-white/[0.04] ring-1 ring-white/10',
                    square ? 'aspect-square' : 'mb-3 [break-inside:avoid] sm:mb-4',
                  )}
                >
                  <FadeImage
                    src={photo.thumb}
                    alt={`${name}: ${KIND_LABEL[section.kind].toLowerCase()}`}
                    {...(square
                      ? { fill: true, sizes: '(min-width: 640px) 33vw, 50vw' }
                      : { width: photo.width, height: photo.height })}
                    priority={start + i < 3}
                    className={cn(
                      'group-hover:scale-[1.03]',
                      square ? 'object-cover' : 'h-auto w-full',
                    )}
                  />
                </button>
              ))}
            </div>
          </section>
        );
      })}

      {open !== null && items[open] && (
        <Lightbox
          items={items}
          index={open}
          onIndex={setOpen}
          onClose={() => setOpen(null)}
          names={names}
          linkProducts={false}
        />
      )}
    </div>
  );
}
