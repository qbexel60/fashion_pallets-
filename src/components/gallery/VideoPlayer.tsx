'use client';

import { useCallback, useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import Link from 'next/link';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Maximize,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  VIDEO_KIND_LABEL,
  formatDate,
  formatDuration,
  productHref,
  videoName,
  type GalleryVideo,
} from '@/lib/gallery-shared';
import { cn } from '@/lib/utils';

/** Sound stays on or off from one video to the next, and the next time the player opens */
let soundOn = true;
/** Up to this many videos, the top shows one bar per video, like stories */
const MAX_BARS = 12;
const SPEEDS = [1, 1.5, 2];

type Props = {
  videos: GalleryVideo[];
  index: number;
  onIndex: (index: number) => void;
  onClose: () => void;
  /** Product id -> name */
  names: Record<string, string>;
  /** Product id -> its cover's small image */
  productCovers: Record<string, string>;
  /** The product whose page the player is on: shown first, and not linked */
  currentProduct?: string;
};

/**
 * Full-screen video player. Short videos play like stories: the video glows into the background, bars on top,
 * the list's other videos underneath, swipe up for the next one. Lives get a bigger player with skip, speed
 * and full screen, and the other videos listed below.
 */
export default function VideoPlayer({ videos, index, onIndex, onClose, names, productCovers, currentProduct }: Props) {
  const video = videos[index];
  const count = videos.length;
  const live = video.kind === 'live';
  const ref = useRef<HTMLVideoElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(!soundOn);
  const [time, setTime] = useState(0);
  const [length, setLength] = useState(video.duration);
  const [waiting, setWaiting] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [controls, setControls] = useState(true);
  // Counts taps on the live controls, so they stay up a while after each one
  const [touched, setTouched] = useState(0);
  const wake = () => {
    setControls(true);
    setTouched((n) => n + 1);
  };
  const speedRef = useRef(speed);
  speedRef.current = speed;

  const go = useCallback(
    (step: number) => {
      const next = index + step;
      if (next >= 0 && next < count) onIndex(next);
    },
    [index, count, onIndex],
  );

  const toggle = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    if (el.paused) el.play().catch(() => {});
    else el.pause();
  }, []);

  const toggleMute = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    el.muted = !el.muted;
    soundOn = !el.muted;
    setMuted(el.muted);
    if (el.paused) el.play().catch(() => {});
  }, []);

  const seekBy = useCallback((seconds: number) => {
    const el = ref.current;
    if (el) el.currentTime = Math.min(Math.max(el.currentTime + seconds, 0), el.duration || 0);
  }, []);

  // No page scrolling behind the player
  useEffect(() => {
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = overflow;
    };
  }, []);

  // Each video starts from the beginning, with sound when the browser allows it
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    setTime(0);
    setLength(video.duration);
    setWaiting(true);
    setControls(true);
    el.defaultPlaybackRate = speedRef.current;
    el.playbackRate = speedRef.current;
    el.muted = !soundOn;
    setMuted(!soundOn);
    el.play().catch(() => {
      // Some phones only allow sound after a tap: play without it until then
      el.muted = true;
      setMuted(true);
      el.play().catch(() => {
        setPlaying(false);
        setWaiting(false);
      });
    });
    const next = videos[index + 1];
    if (next) new window.Image().src = next.poster;
  }, [video.url, video.duration, videos, index]);

  // Progress bars move smoothly while playing (set directly, so the player does not redraw 60 times a second)
  useEffect(() => {
    let frame = 0;
    const paint = () => {
      const el = ref.current;
      const ratio = el && el.duration ? el.currentTime / el.duration : 0;
      root.current?.querySelectorAll<HTMLElement>('[data-progress]').forEach((bar) => {
        if (bar.dataset.progress === 'left') bar.style.left = `${ratio * 100}%`;
        else bar.style.width = `${ratio * 100}%`;
      });
      if (playing) frame = requestAnimationFrame(paint);
    };
    paint();
    return () => cancelAnimationFrame(frame);
  }, [playing, index, time]);

  // Live controls fade away while it plays
  useEffect(() => {
    if (!live || !playing || !controls) return;
    const timer = setTimeout(() => setControls(false), 2800);
    return () => clearTimeout(timer);
  }, [live, playing, controls, touched]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === ' ' || e.key === 'k') {
        e.preventDefault();
        toggle();
      } else if (e.key === 'm') toggleMute();
      else if (live && e.key === 'ArrowLeft') seekBy(-10);
      else if (live && e.key === 'ArrowRight') seekBy(10);
      else if (e.key === 'ArrowDown' || e.key === 'ArrowRight') go(1);
      else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [live, go, onClose, toggle, toggleMute, seekBy]);

  const linked = (video.products ?? []).filter((id) => names[id]);
  // On a product's page, that product comes first
  const ids =
    currentProduct && linked.includes(currentProduct)
      ? [currentProduct, ...linked.filter((id) => id !== currentProduct)]
      : linked;
  const title = video.title || videoName(video, names);

  const media = (
    <video
      ref={ref}
      src={video.url}
      poster={video.poster}
      playsInline
      preload="auto"
      aria-label={title}
      onPlay={() => setPlaying(true)}
      onPause={() => setPlaying(false)}
      onWaiting={() => setWaiting(true)}
      onPlaying={() => setWaiting(false)}
      onCanPlay={() => setWaiting(false)}
      onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
      onLoadedMetadata={(e) => {
        if (Number.isFinite(e.currentTarget.duration)) setLength(e.currentTarget.duration);
        e.currentTarget.playbackRate = speedRef.current;
      }}
      onEnded={() => {
        if (!live && index < count - 1) go(1);
      }}
      className="absolute inset-0 h-full w-full object-contain"
    />
  );

  return (
    <div
      ref={root}
      role="dialog"
      aria-modal="true"
      aria-label={`${VIDEO_KIND_LABEL[video.kind]} video: ${title}`}
      className="fixed inset-0 z-[7000] overflow-hidden bg-[#050407] font-sans text-white animate-in fade-in duration-200"
    >
      {/* The video's colours glow into the background */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        key={video.thumb}
        src={video.thumb}
        alt=""
        aria-hidden
        className="pointer-events-none absolute inset-0 h-full w-full scale-125 object-cover opacity-70 blur-[50px] saturate-150 brightness-[0.8] animate-in fade-in duration-500"
      />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(110%_75%_at_50%_42%,rgba(5,4,7,0)_0%,rgba(5,4,7,0.55)_70%,rgba(5,4,7,0.95)_100%)]" />

      {live ? (
        <LiveLayout
          {...{ video, videos, index, onIndex, onClose, names, productCovers, currentProduct, title, ids }}
          {...{ playing, muted, time, length, waiting, speed, controls }}
          media={media}
          onToggle={toggle}
          onMute={toggleMute}
          onSeekBy={(seconds) => {
            seekBy(seconds);
            wake();
          }}
          onSeek={(ratio) => {
            const el = ref.current;
            if (el && el.duration) el.currentTime = ratio * el.duration;
            wake();
          }}
          onSpeed={() => {
            const next = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length];
            setSpeed(next);
            if (ref.current) ref.current.playbackRate = next;
            wake();
          }}
          onControls={() => setControls((c) => !c)}
          onFullscreen={() => {
            const el = ref.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
            if (!el) return;
            if (el.requestFullscreen) el.requestFullscreen().catch(() => el.webkitEnterFullscreen?.());
            else el.webkitEnterFullscreen?.();
          }}
        />
      ) : (
        <StoryLayout
          {...{ video, videos, index, onIndex, onClose, names, productCovers, currentProduct, title, ids }}
          {...{ playing, muted, time, length, waiting }}
          media={media}
          onToggle={toggle}
          onMute={toggleMute}
          onGo={go}
          onSeek={(ratio) => {
            const el = ref.current;
            if (el && el.duration) el.currentTime = ratio * el.duration;
          }}
        />
      )}
    </div>
  );
}

type LayoutProps = Omit<Props, 'onClose'> & {
  onClose: () => void;
  video: GalleryVideo;
  title: string;
  ids: string[];
  media: ReactNode;
  playing: boolean;
  muted: boolean;
  time: number;
  length: number;
  waiting: boolean;
  onToggle: () => void;
  onMute: () => void;
  onSeek: (ratio: number) => void;
};

function StoryLayout({
  video,
  videos,
  index,
  onIndex,
  onClose,
  names,
  productCovers,
  currentProduct,
  title,
  ids,
  media,
  playing,
  muted,
  time,
  length,
  waiting,
  onToggle,
  onMute,
  onGo,
  onSeek,
}: LayoutProps & { onGo: (step: number) => void }) {
  const count = videos.length;
  const strip = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);

  useEffect(() => {
    strip.current
      ?.querySelector('[aria-current="true"]')
      ?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  }, [index]);

  const ratio = video.width && video.height ? video.width / video.height : 9 / 16;

  return (
    <div className="relative flex h-full flex-col pb-[env(safe-area-inset-bottom)]">
      {/* One bar per video, like stories; a long list shows only this video's bar */}
      <div className="flex gap-1 px-4 pt-3" aria-hidden>
        {count <= MAX_BARS ? (
          videos.map((v, i) => (
            <div key={v.url} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/25">
              {i < index && <div className="h-full w-full rounded-full bg-white" />}
              {i === index && <div data-progress="width" className="h-full w-0 rounded-full bg-white" />}
            </div>
          ))
        ) : (
          <div className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/25">
            <div data-progress="width" className="h-full w-0 rounded-full bg-white" />
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-3 px-4 pt-3">
        <ProductHeading
          ids={ids}
          names={names}
          productCovers={productCovers}
          currentProduct={currentProduct}
          subtitle={count > 1 ? `Video ${index + 1} of ${count}` : VIDEO_KIND_LABEL[video.kind]}
        />
        <GlassButton label="Close" onClick={onClose} className="h-10 w-10 shrink-0">
          <X className="h-[18px] w-[18px]" strokeWidth={2.2} />
        </GlassButton>
      </div>

      <div className="relative flex min-h-0 flex-1 px-3 py-4 sm:px-20">
        <div className="flex h-full w-full items-center justify-center [container-type:size]">
          <div
            className="relative touch-none overflow-hidden rounded-[22px] bg-black shadow-[0_28px_80px_rgba(0,0,0,0.6)] ring-1 ring-white/[0.12] sm:rounded-[26px]"
            style={{ width: `min(100cqw, calc(100cqh * ${ratio}))`, height: `min(100cqh, calc(100cqw / ${ratio}))` }}
            onTouchStart={(e) => {
              touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
              swiped.current = false;
            }}
            onTouchEnd={(e) => {
              if (!touch.current) return;
              const dx = e.changedTouches[0].clientX - touch.current.x;
              const dy = e.changedTouches[0].clientY - touch.current.y;
              touch.current = null;
              if (Math.abs(dy) > 60 && Math.abs(dy) > Math.abs(dx)) {
                swiped.current = true;
                onGo(dy < 0 ? 1 : -1);
              }
            }}
            onClick={() => {
              if (swiped.current) swiped.current = false;
              else onToggle();
            }}
          >
            {media}
            <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,0.35)_0%,rgba(0,0,0,0)_18%,rgba(0,0,0,0)_58%,rgba(0,0,0,0.82)_100%)]" />

            <div className="absolute inset-x-3.5 top-3.5 flex items-center justify-between">
              <KindTag video={video} />
              <GlassButton
                label={muted ? 'Turn sound on' : 'Turn sound off'}
                onClick={(e) => {
                  e.stopPropagation();
                  onMute();
                }}
                className="h-[38px] w-[38px]"
              >
                {muted ? <VolumeX className="h-[17px] w-[17px]" /> : <Volume2 className="h-[17px] w-[17px]" />}
              </GlassButton>
            </div>

            <CenterState playing={playing} waiting={waiting} />

            <div className="absolute inset-x-4 bottom-4 sm:inset-x-5">
              <p className="font-[family-name:var(--font-yourfont)] text-[22px] leading-tight tracking-[-0.01em] [text-shadow:0_1px_12px_rgba(0,0,0,0.35)]">
                {title}
              </p>
              <p className="mt-1 text-xs text-white/70">{formatDate(video.date)}</p>
              <SeekBar time={time} length={length} onSeek={onSeek} className="mt-4" />
              <div className="mt-2 flex justify-between text-[11px] tabular-nums text-white/70">
                <span>{formatDuration(time)}</span>
                <span>{formatDuration(length)}</span>
              </div>
            </div>
          </div>
        </div>

        {count > 1 && (
          <div className="absolute right-4 top-1/2 hidden -translate-y-1/2 flex-col gap-3 sm:flex">
            <GlassButton label="Previous video" onClick={() => onGo(-1)} disabled={index === 0} className="h-11 w-11">
              <ChevronUp className="h-5 w-5" />
            </GlassButton>
            <GlassButton
              label="Next video"
              onClick={() => onGo(1)}
              disabled={index === count - 1}
              className="h-11 w-11"
            >
              <ChevronDown className="h-5 w-5" />
            </GlassButton>
          </div>
        )}
      </div>

      {count > 1 && (
        <div ref={strip} className="overflow-x-auto pb-4 [scrollbar-width:none]">
          <div role="group" aria-label="Videos" className="mx-auto flex w-max gap-2.5 px-4 pt-1">
            {videos.map((v, i) => (
              <button
                key={v.url}
                type="button"
                aria-current={i === index}
                aria-label={`${VIDEO_KIND_LABEL[v.kind]} video: ${v.title || videoName(v, names)}`}
                onClick={() => onIndex(i)}
                className={cn(
                  'relative h-[74px] w-[42px] shrink-0 overflow-hidden rounded-[10px] bg-white/10 transition duration-300',
                  i === index
                    ? '-translate-y-0.5 ring-2 ring-white'
                    : 'opacity-50 ring-1 ring-white/20 hover:opacity-80',
                )}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={v.thumb} alt="" loading="lazy" className="h-full w-full object-cover" />
                {v.kind === 'live' && (
                  <span className="absolute left-1 top-1 h-1.5 w-1.5 rounded-full bg-[#ff3b30]" aria-hidden />
                )}
              </button>
            ))}
          </div>
        </div>
      )}
      <p className="pb-3 text-center text-[11.5px] text-white/45 sm:hidden" aria-hidden>
        {count > 1 && index < count - 1 ? 'Swipe up for the next video' : ' '}
      </p>
    </div>
  );
}

function LiveLayout({
  video,
  videos,
  index,
  onIndex,
  onClose,
  names,
  productCovers,
  currentProduct,
  title,
  ids,
  media,
  playing,
  muted,
  time,
  length,
  waiting,
  speed,
  controls,
  onToggle,
  onMute,
  onSeek,
  onSeekBy,
  onSpeed,
  onControls,
  onFullscreen,
}: LayoutProps & {
  speed: number;
  controls: boolean;
  onSeekBy: (seconds: number) => void;
  onSpeed: () => void;
  onControls: () => void;
  onFullscreen: () => void;
}) {
  const shown = controls || !playing;
  const scroller = useRef<HTMLDivElement>(null);
  // Another video picked from the list below: back up to the player
  useEffect(() => {
    scroller.current?.scrollTo({ top: 0, behavior: 'smooth' });
  }, [index]);
  // The list's other lives, starting after this one; its other videos when it has no other lives
  const rest = [...videos.slice(index + 1), ...videos.slice(0, index)];
  const lives = rest.filter((v) => v.kind === 'live');
  const others = (lives.length ? lives : rest).slice(0, 12);

  return (
    <div className="relative flex h-full flex-col">
      <div className="flex items-center justify-between px-4 pt-3">
        <GlassButton label="Close" onClick={onClose} className="h-10 w-10">
          <ChevronLeft className="h-5 w-5" strokeWidth={2.2} />
        </GlassButton>
        <KindTag video={video} label="Live video" />
        <span className="h-10 w-10" />
      </div>

      <div
        ref={scroller}
        className="min-h-0 flex-1 overflow-y-auto pb-[max(1.5rem,env(safe-area-inset-bottom))] [scrollbar-width:none]"
      >
        <div className="mx-auto max-w-3xl px-3 pt-3">
          <div
            className="relative h-[min(58dvh,560px)] overflow-hidden rounded-3xl bg-black shadow-[0_28px_80px_rgba(0,0,0,0.55)] ring-1 ring-white/[0.12]"
            onClick={onControls}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={video.thumb}
              alt=""
              aria-hidden
              className="absolute inset-0 h-full w-full scale-110 object-cover opacity-60 blur-2xl"
            />
            {media}
            <div
              className={cn(
                'absolute inset-0 transition-opacity duration-300',
                shown ? 'opacity-100' : 'pointer-events-none opacity-0',
              )}
            >
              <div className="absolute inset-0 bg-black/30" />
              <div className="absolute inset-x-0 top-1/2 flex -translate-y-1/2 items-center justify-center gap-7">
                <GlassButton
                  label="Back 10 seconds"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSeekBy(-10);
                  }}
                  className="h-[52px] w-[52px]"
                >
                  <RotateCcw className="h-[22px] w-[22px]" />
                </GlassButton>
                <button
                  type="button"
                  aria-label={playing ? 'Pause' : 'Play'}
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggle();
                  }}
                  className="grid h-[72px] w-[72px] place-items-center rounded-full bg-white/[0.92] text-[#050407] shadow-[0_8px_30px_rgba(0,0,0,0.35)] transition hover:bg-white"
                >
                  {playing ? (
                    <Pause className="h-7 w-7 fill-current" />
                  ) : (
                    <Play className="ml-1 h-7 w-7 fill-current" />
                  )}
                </button>
                <GlassButton
                  label="Forward 10 seconds"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSeekBy(10);
                  }}
                  className="h-[52px] w-[52px]"
                >
                  <RotateCw className="h-[22px] w-[22px]" />
                </GlassButton>
              </div>
              <div
                className="absolute inset-x-0 bottom-0 bg-gradient-to-b from-transparent to-black/75 px-4 pb-3 pt-10"
                onClick={(e) => e.stopPropagation()}
              >
                <SeekBar time={time} length={length} onSeek={onSeek} />
                <div className="mt-2.5 flex items-center gap-2 text-xs tabular-nums">
                  <span>{formatDuration(time)}</span>
                  <span className="text-white/55">/ {formatDuration(length)}</span>
                  <button
                    type="button"
                    onClick={onSpeed}
                    aria-label={`Speed ${speed}×`}
                    className="ml-auto h-7 rounded-full bg-white/[0.14] px-2.5 text-xs font-bold transition hover:bg-white/25"
                  >
                    {speed}×
                  </button>
                  <button
                    type="button"
                    onClick={onMute}
                    aria-label={muted ? 'Turn sound on' : 'Turn sound off'}
                    className="grid h-8 w-8 place-items-center rounded-full transition hover:bg-white/10"
                  >
                    {muted ? <VolumeX className="h-[17px] w-[17px]" /> : <Volume2 className="h-[17px] w-[17px]" />}
                  </button>
                  <button
                    type="button"
                    onClick={onFullscreen}
                    aria-label="Full screen"
                    className="grid h-8 w-8 place-items-center rounded-full transition hover:bg-white/10"
                  >
                    <Maximize className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
            {waiting && playing && <Spinner />}
          </div>

          <div className="px-1 pt-4">
            <p className="text-xs text-white/55">
              {formatDate(video.date)} · {formatDuration(length)}
            </p>
            <h2 className="mt-1.5 font-[family-name:var(--font-yourfont)] text-2xl leading-tight tracking-[-0.01em]">
              {title}
            </h2>

            {ids.length > 0 && (
              <div className="mt-3.5 space-y-2">
                {ids.map((id) => {
                  const inner = (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={productCovers[id]} alt="" className="h-10 w-10 shrink-0 rounded-[10px] object-cover" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13.5px] font-semibold">{names[id]}</span>
                        <span className="block text-xs text-white/55">
                          {id !== currentProduct ? 'See its photos, real pictures and reviews' : 'This product'}
                        </span>
                      </span>
                      {id !== currentProduct && <ChevronRight className="h-4 w-4 shrink-0" />}
                    </>
                  );
                  const box =
                    'flex items-center gap-3 rounded-2xl bg-white/[0.06] px-3 py-2.5 ring-1 ring-inset ring-white/10';
                  return id !== currentProduct ? (
                    <Link key={id} href={productHref(id)} className={cn(box, 'transition hover:bg-white/[0.1]')}>
                      {inner}
                    </Link>
                  ) : (
                    <div key={id} className={box}>
                      {inner}
                    </div>
                  );
                })}
              </div>
            )}

            {others.length > 0 && (
              <>
                <h3 className="mb-3 mt-6 text-[15px] font-semibold">
                  {lives.length ? 'More live videos' : 'More videos'}
                </h3>
                <div className="space-y-3">
                  {others.map((v) => (
                    <button
                      key={v.url}
                      type="button"
                      onClick={() => onIndex(videos.indexOf(v))}
                      className="flex w-full items-center gap-3 rounded-xl text-left transition hover:bg-white/[0.04]"
                    >
                      <span className="relative h-[60px] w-[46px] shrink-0 overflow-hidden rounded-[10px] bg-white/10">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={v.thumb} alt="" loading="lazy" className="h-full w-full object-cover" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13.5px] font-medium">
                          {v.title || videoName(v, names)}
                        </span>
                        <span className="mt-0.5 block text-xs text-white/55">
                          {v.kind !== 'live' && `${VIDEO_KIND_LABEL[v.kind]} · `}
                          {formatDate(v.date)} · {formatDuration(v.duration)}
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/** The product's photo and name at the top of the player, linking to its page */
function ProductHeading({
  ids,
  names,
  productCovers,
  currentProduct,
  subtitle,
}: {
  ids: string[];
  names: Record<string, string>;
  productCovers: Record<string, string>;
  currentProduct?: string;
  subtitle: string;
}) {
  const id = ids[0];
  const link = id && id !== currentProduct;
  const inner = (
    <>
      {id && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={productCovers[id]}
          alt=""
          className="h-9 w-9 shrink-0 rounded-full object-cover ring-[1.5px] ring-white/60"
        />
      )}
      <span className="min-w-0">
        <span className="flex items-center gap-1 text-sm font-semibold">
          <span className="truncate">{id ? names[id] : 'Fashion Palette BD'}</span>
          {ids.length > 1 && <span className="shrink-0 text-white/60">+{ids.length - 1}</span>}
          {link && <ChevronRight className="h-3.5 w-3.5 shrink-0" strokeWidth={2.4} />}
        </span>
        <span className="mt-0.5 block text-xs text-white/65">{subtitle}</span>
      </span>
    </>
  );
  return link ? (
    <Link href={productHref(id)} className="flex min-w-0 items-center gap-2.5">
      {inner}
    </Link>
  ) : (
    <div className="flex min-w-0 items-center gap-2.5">{inner}</div>
  );
}

function KindTag({ video, label }: { video: GalleryVideo; label?: string }) {
  return (
    <span className="inline-flex h-[26px] items-center gap-1.5 rounded-full bg-black/35 px-2.5 text-[11.5px] font-semibold tracking-[0.02em] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.2)] backdrop-blur-xl">
      {video.kind === 'live' && <span className="h-1.5 w-1.5 rounded-full bg-[#ff3b30]" aria-hidden />}
      {label ?? (video.kind === 'review' ? 'Customer review' : `${VIDEO_KIND_LABEL[video.kind]} video`)}
    </span>
  );
}

/** A thin bar to jump through the video, by tapping or dragging */
function SeekBar({
  time,
  length,
  onSeek,
  className,
}: {
  time: number;
  length: number;
  onSeek: (ratio: number) => void;
  className?: string;
}) {
  const seek = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    onSeek(Math.min(Math.max((e.clientX - box.left) / box.width, 0), 1));
  };
  return (
    <div
      role="slider"
      aria-label="Seek"
      aria-valuemin={0}
      aria-valuemax={Math.round(length)}
      aria-valuenow={Math.round(time)}
      aria-valuetext={`${formatDuration(time)} of ${formatDuration(length)}`}
      tabIndex={-1}
      className={cn('relative -my-2 cursor-pointer touch-none py-2', className)}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => {
        e.stopPropagation();
        e.currentTarget.setPointerCapture(e.pointerId);
        seek(e);
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) seek(e);
      }}
    >
      <div className="relative h-[3px] rounded-full bg-white/25">
        <div data-progress="width" className="absolute inset-y-0 left-0 w-0 rounded-full bg-white" />
        <div
          data-progress="left"
          className="absolute top-1/2 h-[13px] w-[13px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_2px_8px_rgba(0,0,0,0.4)]"
        />
      </div>
    </div>
  );
}

function CenterState({ playing, waiting }: { playing: boolean; waiting: boolean }) {
  if (playing && waiting) return <Spinner />;
  if (playing || waiting) return null;
  return (
    <div className="pointer-events-none absolute inset-0 grid place-items-center">
      <span className="grid h-16 w-16 place-items-center rounded-full bg-black/35 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.2)] backdrop-blur-xl animate-in fade-in zoom-in-90 duration-200">
        <Play className="ml-1 h-7 w-7 fill-white text-white" />
      </span>
    </div>
  );
}

function Spinner() {
  return (
    <div className="pointer-events-none absolute inset-0 grid place-items-center" aria-label="Loading">
      <span className="h-9 w-9 animate-spin rounded-full border-[3px] border-white/25 border-t-white motion-reduce:animate-none" />
    </div>
  );
}

function GlassButton({
  label,
  onClick,
  className,
  disabled,
  children,
}: {
  label: string;
  onClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
  className?: string;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'grid place-items-center rounded-full bg-white/[0.12] text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.18)] backdrop-blur-xl transition hover:bg-white/20 disabled:opacity-30',
        className,
      )}
    >
      {children}
    </button>
  );
}
