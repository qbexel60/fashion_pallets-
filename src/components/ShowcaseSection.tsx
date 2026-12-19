'use client';

import { copyWidth, photoSrcSet, type GalleryPhoto } from '@/lib/gallery-shared';
import { cn } from '@/lib/utils';
import Link from 'next/link';
import React, { useEffect, useRef } from 'react';
import { trySrcInstead } from './gallery/FadeImage';
import { ArrowDownIcon, ArrowRightIcon } from './HomeIcons';

/** What a section needs of a photo */
export type ShowcasePhoto = Pick<GalleryPhoto, 'thumb' | 'width' | 'height'>;

export default function ShowcaseSection({
  title,
  description,
  images,
  section,
}: {
  title: string;
  description: string;
  section: string;
  /** The photos shown, at most 3 */
  images: ShowcasePhoto[];
}) {
  return (
    <div className="mb-10">
      <h3 className="text-xl border-[#B947C7] border-2 py-2 px-4 inline-flex items-center gap-2 font-medium rounded-full mb-5">
        <span>{title}</span>
        <ArrowDownIcon className="pt-[1px]" />
      </h3>
      <p className="text-[19px]">{description}</p>
      <div className="grid grid-cols-3 gap-4 mt-5">
        {images.map((image, index) => (
          <RenderImage key={index} image={image} section={section} />
        ))}
      </div>
      {/* The link itself looks like a button: a <button> inside it would be a second Tab stop, and invalid HTML */}
      <Link
        href={`/gallery/${section}`}
        className="mt-5 text-[#ffffff] bg-[#B947C7] border-2 py-2 px-4 inline-flex items-center gap-2 font-medium rounded-full"
      >
        <span>See More</span>
        <ArrowRightIcon />
      </Link>
    </div>
  );
}

// Every gallery photo has its 600 px wide thumbnail and, next to it, a 320 px and a 500 px wide copy (<hash>-s.webp
// and <hash>-m.webp), all three in photoSrcSet
const SMALL_WIDTH = 320;
const THUMB_WIDTH = 600;
// The container is the screen's width on phones, then 640, 768, 1024, 1280 and 1536 px wide. No value for 1536 px:
// there the one for 1280 px picks the same file, the 600 px one, on screens of 1x and more (only zoomed out to 75% or
// less would the 320 px one come, and it is then big enough), and one value fewer kept the home page's HTML short.
const CONTAINER_WIDTHS = [1280, 1024, 768, 640];

/**
 * The thumbnail and its copies, with `sizes` set to the width the photo is drawn at: one of the 3 columns (the
 * container minus its 2 x 16 px padding and the 2 x 16 px gaps, divided by 3), times `zoom` when object-cover draws
 * the photo wider than its box (a landscape photo in a square or tall box, cropped at the sides). The 500 px copy is
 * what 1x computers (406 px columns), tablets and 390-430 px phones at 3x take instead of the thumbnail.
 */
function thumbnailSources(image: ShowcasePhoto, boxAspect: number) {
  // Only gallery photos have the copies (never video covers): no srcset for any other image, nor for a photo whose
  // copies are all as wide as itself
  const srcSet = photoSrcSet(image);
  if (!srcSet || copyWidth(image, SMALL_WIDTH) >= copyWidth(image, THUMB_WIDTH)) return {};
  const aspect = image.width > 0 && image.height > 0 ? image.width / image.height : boxAspect;
  const zoom = Math.max(1, Math.round((aspect / boxAspect) * 100) / 100);
  const wider = CONTAINER_WIDTHS.map(
    (container) => `(min-width: ${container}px) ${Math.ceil(((container - 64) / 3) * zoom)}px`,
  );
  const phone = zoom === 1 ? '/ 3' : `* ${Math.round((zoom / 3) * 1000) / 1000}`;
  return { srcSet, sizes: [...wider, `calc((100vw - 64px) ${phone})`].join(', ') };
}

function RenderImage({ image, section }: { image: ShowcasePhoto; section: string }) {
  const aspectRatio = section === 'reviews' ? 'aspect-[9/16]' : 'aspect-[1/1]';
  const { srcSet, sizes } = thumbnailSources(image, section === 'reviews' ? 9 / 16 : 1);
  const ref = useRef<HTMLImageElement>(null);

  // A copy that fails to load (one missing from R2, say) gives way to the thumbnail, also when it failed before the
  // page's scripts ran. If that fails too, the alt text shows.
  useEffect(() => {
    const img = ref.current;
    if (!img) return;
    const fail = () => {
      if (!trySrcInstead(img)) img.style.removeProperty('color');
    };
    if (img.complete && img.currentSrc && !img.naturalWidth) fail();
    img.addEventListener('error', fail);
    return () => img.removeEventListener('error', fail);
  }, []);

  return (
    <div>
      {/* eslint-disable-next-line @next/next/no-img-element -- R2 thumbnails in the sizes the page needs, see above */}
      <img
        ref={ref}
        src={image.thumb}
        srcSet={srcSet}
        sizes={sizes}
        className={cn('rounded-lg object-cover w-full', aspectRatio)}
        alt={section === 'reviews' ? 'Customer review' : section === 'real' ? 'Real picture' : 'Pre-order product'}
        width={300}
        height={300}
        loading="lazy"
        decoding="async"
        style={{ color: 'transparent' }}
      />
    </div>
  );
}
