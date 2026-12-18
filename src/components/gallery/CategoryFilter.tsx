'use client';

import { getImageProps } from 'next/image';
import { X } from 'lucide-react';
import FadeImage from './FadeImage';
import { useUrlParam, type Address } from './useUrlParam';
import { CATEGORY_LABEL, GALLERY_CATEGORIES, smallPhoto, type GalleryCategory } from '@/lib/gallery-shared';
import { cn } from '@/lib/utils';

/** The chosen type, kept in the address (?type=shoes); null shows every type */
export const useCategory = (address: Address) => useUrlParam(address, 'type', GALLERY_CATEGORIES);

/** How wide a type's circle shows: 52px on phones, 64px from sm */
const CIRCLE_SIZES = '(min-width: 640px) 64px, 52px';

/**
 * A type's photo at the circle's own size, from Next's image optimizer: a few KB from the site itself rather than
 * the whole 600px thumbnail, and off the photo store's few connections, which the first photos of the page need.
 * Only the optimizer's widths that a circle uses on 1x to 3x screens (64 to 256px): 5 photos in at most 4 widths,
 * about 20 of its 5,000 transformations a month. Should the optimizer fail, the photo's 320px copy (src) shows.
 */
function circlePhoto(thumb: string) {
  const { props } = getImageProps({ src: thumb, alt: '', fill: true, sizes: CIRCLE_SIZES });
  const srcSet = props.srcSet
    ?.split(', ')
    .filter((candidate) => {
      const width = parseInt(candidate.slice(candidate.lastIndexOf(' ') + 1), 10);
      return width >= 64 && width <= 256;
    })
    .join(', ');
  return { src: smallPhoto(thumb), srcSet, sizes: CIRCLE_SIZES };
}

/** One round photo button per type, in one row. Tapping the chosen one again shows everything. */
export default function CategoryFilter({
  value,
  onChange,
  covers,
}: {
  value: GalleryCategory | null;
  onChange: (value: GalleryCategory | null) => void;
  /** Type -> photo shown in its button */
  covers: Record<GalleryCategory, string>;
}) {
  return (
    <div role="group" aria-label="Show one type" className="mb-4 grid grid-cols-5 gap-1.5 sm:mb-7 sm:flex sm:gap-4">
      {GALLERY_CATEGORIES.map((category) => {
        const active = value === category;
        return (
          <button
            key={category}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(active ? null : category)}
            className="group flex min-w-0 flex-col items-center gap-1.5 font-sans sm:w-24 sm:gap-2"
          >
            <span className="relative w-[calc(100%_-_8px)] max-w-[52px] sm:max-w-[64px]">
              <span
                className={cn(
                  'relative block aspect-square overflow-hidden rounded-full bg-white/[0.06] ring-offset-2 ring-offset-[#030507] transition duration-300',
                  active ? 'ring-2 ring-white' : 'ring-1 ring-white/15 group-hover:ring-white/40',
                  value && !active && 'opacity-45 group-hover:opacity-80',
                )}
              >
                {covers[category] && (
                  <FadeImage
                    {...circlePhoto(covers[category])}
                    alt=""
                    fill
                    className="object-cover group-hover:scale-[1.06]"
                  />
                )}
              </span>
              {active && (
                <span className="absolute -right-1 -top-1 grid h-4 w-4 place-items-center rounded-full bg-white text-black shadow sm:h-5 sm:w-5">
                  <X className="h-2.5 w-2.5 sm:h-3 sm:w-3" strokeWidth={3} />
                </span>
              )}
            </span>
            <span
              className={cn(
                'text-center text-[11px] leading-tight transition sm:text-xs',
                active ? 'font-semibold text-white' : 'text-white/60 group-hover:text-white/90',
              )}
            >
              {CATEGORY_LABEL[category]}
            </span>
          </button>
        );
      })}
    </div>
  );
}
