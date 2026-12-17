'use client';

import { useState } from 'react';
import FadeImage from './FadeImage';
import VideoPlayer from './VideoPlayer';
import { DurationBadge, KindBadge } from './VideoBadges';
import { VIDEO_KIND_LABEL, formatDate, videoName, type GalleryVideo } from '@/lib/gallery-shared';

/** A product's videos in one row that scrolls sideways; each opens in the video player. */
export default function ProductVideos({
  productId,
  videos,
  names,
  productCovers,
}: {
  /** The product whose page this is */
  productId: string;
  /** Its videos, in page order */
  videos: GalleryVideo[];
  /** Product id -> name */
  names: Record<string, string>;
  /** Product id -> its cover's small image */
  productCovers: Record<string, string>;
}) {
  const [open, setOpen] = useState<number | null>(null);
  if (!videos.length) return null;

  return (
    <section>
      <h2 className="mb-5 flex items-baseline gap-3 font-sans text-lg font-semibold text-white">
        Videos
        <span className="text-sm font-normal text-white/40">{videos.length}</span>
      </h2>
      <div className="-mx-4 overflow-x-auto pb-2 [scrollbar-width:none] sm:-mx-6">
        <div className="flex w-max gap-3 px-4 sm:gap-4 sm:px-6">
          {videos.map((video, i) => {
            const title = video.title || videoName(video, names);
            return (
              <button
                key={video.url}
                type="button"
                onClick={() => setOpen(i)}
                aria-label={`Play ${VIDEO_KIND_LABEL[video.kind].toLowerCase()} video: ${title}`}
                className="group block w-[150px] shrink-0 text-left font-sans sm:w-[180px]"
              >
                <span className="relative block aspect-[9/16] overflow-hidden rounded-2xl bg-white/[0.04] ring-1 ring-white/10">
                  <FadeImage
                    src={video.thumb}
                    alt=""
                    fill
                    sizes="180px"
                    priority={i < 3}
                    className="object-cover group-hover:scale-[1.03]"
                  />
                  <span className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,0.3)_0%,rgba(0,0,0,0)_25%,rgba(0,0,0,0)_70%,rgba(0,0,0,0.6)_100%)]" />
                  <KindBadge video={video} className="absolute left-2 top-2" />
                  <DurationBadge video={video} className="absolute bottom-2 left-2" />
                </span>
                <span className="mt-2.5 line-clamp-2 block text-[13.5px] font-medium leading-snug text-white/90 group-hover:text-white">
                  {title}
                </span>
                <span className="mt-1 block text-[11.5px] text-white/45">{formatDate(video.date)}</span>
              </button>
            );
          })}
        </div>
      </div>

      {open !== null && videos[open] && (
        <VideoPlayer
          videos={videos}
          index={open}
          onIndex={setOpen}
          onClose={() => setOpen(null)}
          names={names}
          productCovers={productCovers}
          currentProduct={productId}
        />
      )}
    </section>
  );
}
