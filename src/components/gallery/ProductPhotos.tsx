'use client';

import { Fragment, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import FadeImage from './FadeImage';
import Lightbox, { type LightboxItem } from './Lightbox';
import Masonry from './Masonry';
import { useListMemory } from './useListMemory';
import { unpackProductPhotos } from '@/lib/gallery-compact';
import { KIND_LABEL, croppedSizes, photoSrcSet, type GalleryKind, type GalleryPhoto } from '@/lib/gallery-shared';
import { cn } from '@/lib/utils';

/** Photos shown per section at first, and added by each "Show more" */
const PAGE_SIZE = 6;

const photoRatio = (photo: GalleryPhoto) => photo.height / photo.width;

// How wide a photo shows: a column of 2 or 3 (pre-order photos), or 2, 3 or 4 (the walls), in the page's 1152px
// less its padding and the gaps
const SQUARE_SIZES = '(min-width: 1152px) 358px, (min-width: 640px) calc((100vw - 80px) / 3), calc(50vw - 22px)';
const WALL_SIZES =
  '(min-width: 1152px) 264px, (min-width: 1024px) calc((100vw - 96px) / 4), (min-width: 640px) calc((100vw - 80px) / 3), calc(50vw - 22px)';

const TITLES: Record<GalleryKind, string> = {
  preOrdered: 'Pre-order photos',
  real: 'Real pictures',
  reviews: 'Customer reviews',
};

/** A product's pre-order photos, real pictures and reviews, all in one viewer. */
export default function ProductPhotos({
  name,
  data,
  afterPreOrdered,
}: {
  name: string;
  /** Its pre-order photos, real pictures and reviews, and the names of their products, packed (productPhotosData) */
  data: string;
  /** Shown between the pre-order photos and the real pictures (the product's videos) */
  afterPreOrdered?: ReactNode;
}) {
  const { names, sections } = useMemo(() => unpackProductPhotos(data), [data]);
  const [open, setOpen] = useState<number | null>(null);
  const [visible, setVisible] = useState<Partial<Record<GalleryKind, number>>>({});

  // Back from another page finds each section's "Show more" and the scroll position as they were
  useListMemory('product-photos', { visible }, (saved) => {
    const counts = saved.visible;
    if (!counts || typeof counts !== 'object') return;
    const restored: Partial<Record<GalleryKind, number>> = {};
    for (const { kind } of sections) {
      const count = counts[kind];
      if (typeof count === 'number' && count > PAGE_SIZE) restored[kind] = count;
    }
    setVisible(restored);
  });

  const items = useMemo<LightboxItem[]>(
    () => sections.flatMap((s) => s.photos.map((photo) => ({ photo, kind: s.kind }))),
    [sections],
  );

  // Where each section starts in the viewer's list
  const starts = sections.map((_, i) => sections.slice(0, i).reduce((n, s) => n + s.photos.length, 0));
  const shown = (kind: GalleryKind) => visible[kind] ?? PAGE_SIZE;

  // The viewer goes through every photo: when it reaches one not shown yet, show it in the grid too
  const openAt = (index: number) => {
    setOpen(index);
    let sectionIndex = 0;
    while (sectionIndex + 1 < sections.length && starts[sectionIndex + 1] <= index) sectionIndex++;
    const { kind } = sections[sectionIndex];
    const position = index - starts[sectionIndex];
    if (position >= shown(kind)) {
      setVisible((v) => ({ ...v, [kind]: Math.ceil((position + 1) / PAGE_SIZE) * PAGE_SIZE }));
    }
  };

  return (
    <div className="space-y-14">
      {sections.map((section, sectionIndex) => {
        const start = starts[sectionIndex];
        const after = section.kind === 'preOrdered' && afterPreOrdered;
        if (!section.photos.length) return after ? <Fragment key={section.kind}>{after}</Fragment> : null;
        const square = section.kind === 'preOrdered';
        const limit = shown(section.kind);
        // style: a wall photo's place and height, from Masonry
        const tile = (photo: GalleryPhoto, i: number, style?: CSSProperties) => (
          <button
            key={photo.url}
            type="button"
            onClick={() => openAt(start + i)}
            style={style}
            className={cn(
              'group relative block w-full overflow-hidden rounded-2xl bg-white/[0.04] ring-1 ring-white/10',
              square && 'aspect-square',
            )}
          >
            <FadeImage
              src={photo.thumb}
              srcSet={photoSrcSet(photo)}
              // A wider photo is drawn wider than its square (croppedSizes); the walls show each photo whole
              sizes={square ? croppedSizes(SQUARE_SIZES, photo, 1) : WALL_SIZES}
              alt={`${name}: ${KIND_LABEL[section.kind].toLowerCase()}`}
              fill
              priority={start + i < 3}
              fetchPriority={start + i < 2 ? 'high' : undefined}
              className="object-cover group-hover:scale-[1.03]"
            />
          </button>
        );
        return (
          <Fragment key={section.kind}>
            <section>
              <h2 className="mb-5 flex items-baseline gap-3 font-sans text-lg font-semibold text-white">
                {TITLES[section.kind]}
                <span className="text-sm font-normal text-white/40">{section.photos.length}</span>
              </h2>
              {square ? (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
                  {section.photos.slice(0, limit).map((photo, i) => tile(photo, i))}
                </div>
              ) : (
                // Real pictures and reviews have different heights: in columns that "Show more" never reshuffles
                <Masonry items={section.photos.slice(0, limit)} ratio={photoRatio}>
                  {tile}
                </Masonry>
              )}
              {limit < section.photos.length && (
                <div className="mt-6 flex justify-center">
                  <button
                    type="button"
                    onClick={() => setVisible((v) => ({ ...v, [section.kind]: limit + PAGE_SIZE }))}
                    className="rounded-full px-6 py-2.5 font-sans text-sm font-medium text-white ring-1 ring-white/20 transition hover:bg-white hover:text-black"
                  >
                    Show more · {section.photos.length - limit} left
                  </button>
                </div>
              )}
            </section>
            {/* Its own key: an element from the server page can arrive unresolved, and React checks list keys then */}
            {after && <Fragment key="after">{after}</Fragment>}
          </Fragment>
        );
      })}

      {open !== null && items[open] && (
        <Lightbox
          items={items}
          index={open}
          onIndex={openAt}
          onClose={() => setOpen(null)}
          names={names}
          linkProducts={false}
        />
      )}
    </div>
  );
}
