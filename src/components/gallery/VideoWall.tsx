'use client';

import { useMemo, useState } from 'react';
import CategoryFilter, { useCategory } from './CategoryFilter';
import FadeImage from './FadeImage';
import VideoPlayer, { preloadVideoPlayer, usePreloadVideoPlayer } from './LazyVideoPlayer';
import { DurationBadge, KindBadge } from './VideoBadges';
import { useListMemory } from './useListMemory';
import { useAddress, useUrlParam } from './useUrlParam';
import { unpackVideos } from '@/lib/gallery-compact';
import {
  CATEGORY_LABEL,
  VIDEO_KINDS,
  VIDEO_KIND_LABEL,
  formatDate,
  videoName,
  type GalleryCategory,
  type VideoKind,
} from '@/lib/gallery-shared';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 24;

const FILTER_LABEL: Record<VideoKind, string> = { ...VIDEO_KIND_LABEL, review: 'Reviews' };

/** Every video, newest first, with the type buttons and All / Pre-order / Real / Reviews / Live. */
export default function VideoWall({
  data,
  covers,
}: {
  /**
   * The videos and what the wall shows of their products, packed (videoWallData in gallery.ts): product id -> name,
   * its cover's small image and its type, for the type buttons
   */
  data: string;
  /** Type -> photo shown in its button */
  covers: Record<GalleryCategory, string>;
}) {
  const { videos, names, productCovers, categories } = useMemo(() => unpackVideos(data), [data]);
  const address = useAddress();
  const [type, setType] = useCategory(address);
  const [kind, setKind] = useUrlParam(address, 'kind', VIDEO_KINDS);
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [open, setOpen] = useState<number | null>(null);
  usePreloadVideoPlayer();

  // Back from a product page finds "Show more" and the scroll position as they were
  useListMemory(
    'videos',
    { visible },
    (saved) => {
      if (typeof saved.visible === 'number' && saved.visible > PAGE_SIZE) setVisible(saved.visible);
    },
    address.read,
  );

  const inType = useMemo(
    () => (type ? videos.filter((v) => v.products?.some((id) => categories[id] === type)) : videos),
    [videos, categories, type],
  );
  const filtered = useMemo(() => (kind ? inType.filter((v) => v.kind === kind) : inType), [inType, kind]);

  const choose = (next: VideoKind | null) => {
    setKind(next);
    setVisible(PAGE_SIZE);
  };

  return (
    <div>
      {address.sync}
      <CategoryFilter
        value={type}
        onChange={(v) => {
          setType(v);
          setVisible(PAGE_SIZE);
        }}
        covers={covers}
      />
      <div className="mb-5 flex flex-col gap-2 sm:mb-6 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="group"
          aria-label="Video type"
          className="-mx-4 flex gap-1.5 overflow-x-auto px-4 font-sans [scrollbar-width:none] sm:mx-0 sm:px-0"
        >
          {([null, ...VIDEO_KINDS] as const).map((k) => {
            const active = kind === k;
            return (
              <button
                key={k ?? 'all'}
                type="button"
                aria-pressed={active}
                onClick={() => choose(k)}
                className={cn(
                  // 44 px tall on phones, for a thumb
                  'inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium transition sm:h-9',
                  active
                    ? 'bg-white text-black'
                    : 'bg-white/[0.06] text-white/80 ring-1 ring-white/10 hover:bg-white/[0.1] hover:text-white',
                )}
              >
                {k === 'live' && <span className="h-1.5 w-1.5 rounded-full bg-[#ff3b30]" aria-hidden />}
                {k ? FILTER_LABEL[k] : 'All'}
              </button>
            );
          })}
        </div>
        <p className="hidden font-sans text-xs text-white/45 sm:block">
          {type || kind ? `${filtered.length} of ${videos.length}` : videos.length} videos
        </p>
      </div>

      {filtered.length === 0 ? (
        <p className="py-20 text-center font-sans text-white/50">
          No {type ? `${CATEGORY_LABEL[type]} ` : ''}
          {kind ? `${FILTER_LABEL[kind].toLowerCase()} ` : ''}videos yet.
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
          {filtered.slice(0, visible).map((video, i) => {
            const name = videoName(video, names);
            return (
              <button
                key={video.url}
                type="button"
                onClick={() => setOpen(i)}
                // The player's code, if it hasn't arrived yet
                onPointerDown={preloadVideoPlayer}
                onTouchStart={preloadVideoPlayer}
                onFocus={preloadVideoPlayer}
                aria-label={`Play ${VIDEO_KIND_LABEL[video.kind].toLowerCase()} video: ${name}`}
                className="group relative block aspect-[9/16] w-full overflow-hidden rounded-2xl bg-white/[0.04] text-left font-sans ring-1 ring-white/10"
              >
                {/* Video covers come in one size (360px): no srcset */}
                <FadeImage
                  src={video.thumb}
                  alt=""
                  fill
                  // The first row loads first, once the list on screen is the one the address asks for
                  priority={address.settled && i < 4}
                  fetchPriority={address.settled && i < 2 ? 'high' : undefined}
                  className="object-cover group-hover:scale-[1.03]"
                />
                <span className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,0.3)_0%,rgba(0,0,0,0)_22%,rgba(0,0,0,0)_55%,rgba(0,0,0,0.85)_100%)]" />
                <span className="absolute inset-x-2 top-2 flex items-start justify-between gap-1">
                  <KindBadge video={video} />
                  <DurationBadge video={video} />
                </span>
                <span className="absolute inset-x-2.5 bottom-2.5 text-white">
                  <span className="line-clamp-2 text-[13.5px] font-medium leading-snug">{name}</span>
                  <span className="mt-1 block text-[11.5px] text-white/65">{formatDate(video.date)}</span>
                </span>
              </button>
            );
          })}
        </div>
      )}

      {visible < filtered.length && (
        <div className="mt-10 flex justify-center">
          <button
            type="button"
            onClick={() => setVisible((n) => n + PAGE_SIZE)}
            className="rounded-full px-6 py-2.5 font-sans text-sm font-medium text-white ring-1 ring-white/20 transition hover:bg-white hover:text-black"
          >
            Show more · {filtered.length - visible} left
          </button>
        </div>
      )}

      {open !== null && filtered[open] && (
        <VideoPlayer
          videos={filtered}
          index={open}
          onIndex={(i) => {
            setOpen(i);
            if (i >= visible) setVisible(Math.ceil((i + 1) / PAGE_SIZE) * PAGE_SIZE);
          }}
          onClose={() => setOpen(null)}
          names={names}
          productCovers={productCovers}
        />
      )}
    </div>
  );
}
