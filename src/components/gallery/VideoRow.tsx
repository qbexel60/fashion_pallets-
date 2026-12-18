'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import FadeImage from './FadeImage';
import VideoPlayer, { preloadVideoPlayer, usePreloadVideoPlayer } from './LazyVideoPlayer';
import { DurationBadge, KindBadge } from './VideoBadges';
import { VIDEO_KIND_LABEL, formatDate, videoName, type GalleryVideo } from '@/lib/gallery-shared';
import { cn } from '@/lib/utils';

/** Videos in one row that scrolls sideways, each with its title and date; each opens in the video player. */
export default function VideoRow({
  videos,
  names,
  productCovers,
  currentProduct,
  more,
  className = '-mx-4 sm:-mx-6',
  innerClassName = 'px-4 sm:px-6',
}: {
  videos: GalleryVideo[];
  /** Product id -> name */
  names: Record<string, string>;
  /** Product id -> its cover's small image */
  productCovers: Record<string, string>;
  /** The product whose page the row is on: not linked in the player */
  currentProduct?: string;
  /** A last card linking to more videos */
  more?: { href: string; label: string };
  /** The row runs to the screen's edges: negative margins matching the page's padding */
  className?: string;
  innerClassName?: string;
}) {
  const [open, setOpen] = useState<number | null>(null);
  usePreloadVideoPlayer();
  if (!videos.length) return null;

  return (
    <>
      {/* A thin scrollbar for a mouse or trackpad, which can't swipe the row sideways; none on touch screens */}
      <div
        className={cn(
          'overflow-x-auto pb-2 [scrollbar-width:none] [@media(pointer:fine)]:[scrollbar-color:rgba(255,255,255,0.25)_transparent] [@media(pointer:fine)]:[scrollbar-width:thin]',
          className,
        )}
      >
        <div className={cn('flex w-max gap-3 sm:gap-4', innerClassName)}>
          {videos.map((video, i) => {
            const title = video.title || videoName(video, names);
            return (
              <button
                key={video.url}
                type="button"
                onClick={() => setOpen(i)}
                // The player's code, if it hasn't arrived yet
                onPointerDown={preloadVideoPlayer}
                onTouchStart={preloadVideoPlayer}
                onFocus={preloadVideoPlayer}
                aria-label={`Play ${VIDEO_KIND_LABEL[video.kind].toLowerCase()} video: ${title}`}
                className="group block w-[150px] shrink-0 text-left font-sans sm:w-[180px]"
              >
                <span className="relative block aspect-[9/16] overflow-hidden rounded-2xl bg-white/[0.04] ring-1 ring-white/10">
                  <FadeImage src={video.thumb} alt="" fill className="object-cover group-hover:scale-[1.03]" />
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
          {more && (
            <Link href={more.href} className="group block w-[150px] shrink-0 font-sans sm:w-[180px]">
              <span className="flex aspect-[9/16] flex-col items-center justify-center gap-3 rounded-2xl bg-white/[0.04] px-4 text-center ring-1 ring-white/10 transition group-hover:bg-white/[0.08]">
                <span className="grid h-12 w-12 place-items-center rounded-full bg-white text-black transition group-hover:scale-105">
                  <ArrowRight className="h-5 w-5" />
                </span>
                <span className="text-[13.5px] font-medium leading-snug text-white/90">{more.label}</span>
              </span>
            </Link>
          )}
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
          currentProduct={currentProduct}
        />
      )}
    </>
  );
}
