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
  RefreshCw,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useBackToClose } from '@/hooks/useBackToClose';
import { usePageLock } from '@/hooks/usePageLock';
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
/** Hides a part on short screens, like a phone held sideways, so the video keeps the room */
const HIDE_WHEN_SHORT = '[@media(max-height:500px)]:hidden';
/**
 * The live player's Speed, sound and Full screen buttons: an empty ::before around the pill or circle is the rest of
 * its 44 px target (each button places it). The focus ring is drawn round the pill or circle itself, as Chrome's own
 * ring would also go round the ::before.
 */
const BAR_BUTTON = 'relative before:absolute focus-visible:outline focus-visible:outline-2 focus-visible:outline-white';

/** The browser would not start the video by itself: most often, not with sound before a tap */
const isBlocked = (error: unknown) => (error as { name?: unknown } | null)?.name === 'NotAllowedError';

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
  // The video could not load (e.g. the connection dropped); Play loads it again
  const [failed, setFailed] = useState(false);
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
  // A seek-bar drag in progress, and whether the video was playing when it started
  const drag = useRef<{ playing: boolean } | null>(null);
  // The seek bar was the last part to take focus: the next video's seek bar takes it back (each video gets a new bar)
  const seekBarFocused = useRef(false);

  // The phone's Back button closes the player instead of leaving the page
  useBackToClose(true, onClose);

  const go = useCallback(
    (step: number) => {
      const next = index + step;
      if (next >= 0 && next < count) onIndex(next);
    },
    [index, count, onIndex],
  );

  // Plays the video; after it failed to load, loads it again from where it stopped
  const resume = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    if (el.error) {
      const at = el.currentTime;
      el.load();
      // Before the new load has any data, this sets where it starts
      if (at > 0) el.currentTime = at;
      setFailed(false);
      setWaiting(true);
    }
    el.play().catch(() => {});
  }, []);

  const toggle = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    if (el.paused || el.error) resume();
    else el.pause();
  }, [resume]);

  const toggleMute = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    el.muted = !el.muted;
    soundOn = !el.muted;
    setMuted(el.muted);
    if (el.paused || el.error) resume();
  }, [resume]);

  const seekBy = useCallback((seconds: number) => {
    const el = ref.current;
    if (el) el.currentTime = Math.min(Math.max(el.currentTime + seconds, 0), el.duration || 0);
  }, []);

  // A seek-bar drag started or ended
  const onDrag = (dragging: boolean) => {
    const el = ref.current;
    if (dragging) {
      if (!drag.current) drag.current = { playing: !!el && !el.paused };
      return;
    }
    const was = drag.current;
    drag.current = null;
    if (!el || !was?.playing) return;
    // Let go at the end: go on as if it had ended by itself. Dragged back from the end: keep playing.
    if (el.ended) {
      if (!live && index < count - 1) go(1);
    } else if (el.paused) el.play().catch(() => {});
  };

  // No page scrolling behind the player, and a sideways swipe on it (along the strip of videos, below a live video)
  // is not taken as Chrome's own swipe back, which would close it (useBackToClose)
  usePageLock();

  // Keyboard focus goes back to what opened the player once it closes
  useEffect(() => {
    const opener = document.activeElement;
    return () => {
      if (opener instanceof HTMLElement && opener !== document.body && opener.isConnected) {
        opener.focus({ preventScroll: true });
      }
    };
  }, []);

  // ...and into the player while it is open: on opening, and whenever the focused part went away with the video
  // (another video, a pick from the list below a live, or the story and live layouts swapping). The seek bar takes it
  // back if it had it, so the arrow keys go on seeking; otherwise the player itself takes it (it has no outline), so
  // no button shows a focus ring after a tap.
  useEffect(() => {
    const box = root.current;
    if (!box || box.contains(document.activeElement)) return;
    const seekBar = seekBarFocused.current ? box.querySelector<HTMLElement>('[role="slider"]') : null;
    (seekBar ?? box).focus({ preventScroll: true });
  }, [live, video.url]);

  // Each video starts from the beginning, with sound when the browser allows it
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Cleared once this video is closed or swapped, so a late answer from its play() changes nothing
    let current = true;
    drag.current = null;
    setTime(0);
    setLength(video.duration);
    setWaiting(true);
    setFailed(false);
    setControls(true);
    // Only lives have a speed button: other videos always play at normal speed
    const rate = live ? speedRef.current : 1;
    el.defaultPlaybackRate = rate;
    el.playbackRate = rate;
    el.muted = !soundOn;
    setMuted(!soundOn);
    el.play().catch((error: unknown) => {
      // Paused, swapped or closed before it started, or it failed to load (onError shows that): nothing to do
      if (!current || !isBlocked(error)) return;
      // Some phones only allow sound after a tap: play without it until then
      el.muted = true;
      setMuted(true);
      el.play().catch((again: unknown) => {
        // Not even without sound (e.g. in battery saver): show the Play button
        if (current && isBlocked(again)) {
          setPlaying(false);
          setWaiting(false);
        }
      });
    });
    const next = videos[index + 1];
    if (next) new window.Image().src = next.poster;
    return () => {
      current = false;
      // Closed, or swapped for the other layout's <video>: stop it and its download. When the video changes
      // inside the same <video>, React has already set the new src by now, so that one is left alone.
      if (!el.isConnected) {
        el.pause();
        el.removeAttribute('src');
        el.load();
      }
    };
  }, [video.url, video.duration, videos, index, live]);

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
    // Tab and Shift+Tab go round the player's own buttons, never to the page behind it
    const keepFocus = (e: KeyboardEvent) => {
      const box = root.current;
      if (!box) return;
      const items = Array.from(
        box.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'),
      ).filter((item) => item.getClientRects().length > 0);
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (active === box || !box.contains(active) || active === (e.shiftKey ? first : last)) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      // On the seek bar, the left and right arrows move through the video instead of to another one
      const onSeekBar = e.target instanceof HTMLElement && e.target.getAttribute('role') === 'slider';
      if (e.key === 'Escape') onClose();
      else if (e.key === 'Tab') keepFocus(e);
      else if (e.key === ' ' || e.key === 'k') {
        e.preventDefault();
        toggle();
      } else if (e.key === 'm') toggleMute();
      else if ((live || onSeekBar) && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        e.preventDefault();
        const step = live ? 10 : 5;
        seekBy(e.key === 'ArrowLeft' ? -step : step);
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowRight') go(1);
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
      onPause={() => {
        setPlaying(false);
        // Paused while it was still loading: show the Play button, not nothing
        setWaiting(false);
      }}
      onWaiting={() => setWaiting(true)}
      onPlaying={() => setWaiting(false)}
      onCanPlay={() => setWaiting(false)}
      onError={() => {
        setPlaying(false);
        setWaiting(false);
        setFailed(true);
      }}
      onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
      onLoadedMetadata={(e) => {
        if (Number.isFinite(e.currentTarget.duration)) setLength(e.currentTarget.duration);
        e.currentTarget.playbackRate = live ? speedRef.current : 1;
      }}
      onEnded={() => {
        // On to the next one, but not while the seek bar is still held at the end
        if (!live && !drag.current && index < count - 1) go(1);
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
      tabIndex={-1}
      onFocus={(e) => {
        seekBarFocused.current = e.target instanceof HTMLElement && e.target.getAttribute('role') === 'slider';
      }}
      className="fixed inset-0 z-[7000] overflow-hidden bg-[#050407] font-sans text-white outline-none animate-in fade-in duration-200"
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
          {...{ playing, muted, time, length, waiting, failed, speed, controls }}
          media={media}
          onToggle={toggle}
          onMute={toggleMute}
          onDrag={onDrag}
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
            if (ref.current) {
              ref.current.defaultPlaybackRate = next;
              ref.current.playbackRate = next;
            }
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
          {...{ playing, muted, time, length, waiting, failed }}
          media={media}
          onToggle={toggle}
          onMute={toggleMute}
          onDrag={onDrag}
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
  failed: boolean;
  onToggle: () => void;
  onMute: () => void;
  onSeek: (ratio: number) => void;
  onDrag: (dragging: boolean) => void;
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
  failed,
  onToggle,
  onMute,
  onGo,
  onSeek,
  onDrag,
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

  // On short screens (a phone held sideways) the bars, the strip of videos, the date and the times hide,
  // so the video itself stays big enough to watch
  return (
    <div className="relative flex h-full flex-col pb-[env(safe-area-inset-bottom)]">
      {/* One bar per video, like stories; a long list shows only this video's bar */}
      <div className={`flex gap-1 px-4 pt-3 ${HIDE_WHEN_SHORT}`} aria-hidden>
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

      <div className="flex items-center justify-between gap-3 px-4 pt-3 [@media(max-height:500px)]:pt-2">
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

      <div className="relative flex min-h-0 flex-1 px-3 py-4 sm:px-20 [@media(max-height:500px)]:py-2">
        <div className="flex h-full w-full items-center justify-center [container-type:size]">
          {/* Its size comes from the inline style (cq units); older browsers without them use h-full w-full */}
          <div
            className="relative h-full w-full touch-none overflow-hidden rounded-[22px] bg-black shadow-[0_28px_80px_rgba(0,0,0,0.6)] ring-1 ring-white/[0.12] sm:rounded-[26px]"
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
              <KindTag video={video} className={HIDE_WHEN_SHORT} />
              <GlassButton
                label={muted ? 'Turn sound on' : 'Turn sound off'}
                onClick={(e) => {
                  e.stopPropagation();
                  onMute();
                }}
                className="ml-auto h-[38px] w-[38px]"
              >
                {muted ? <VolumeX className="h-[17px] w-[17px]" /> : <Volume2 className="h-[17px] w-[17px]" />}
              </GlassButton>
            </div>

            <CenterState playing={playing} waiting={waiting} failed={failed} />

            <div className="absolute inset-x-4 bottom-4 sm:inset-x-5">
              <p className="font-[family-name:var(--font-yourfont)] text-[22px] leading-tight tracking-[-0.01em] [text-shadow:0_1px_12px_rgba(0,0,0,0.35)] [@media(max-height:500px)]:line-clamp-1 [@media(max-height:500px)]:text-[16px]">
                {title}
              </p>
              <p className={`mt-1 text-xs text-white/70 ${HIDE_WHEN_SHORT}`}>{formatDate(video.date)}</p>
              {/* A new bar for each video, so a drag still held when the video changes does not seek the next one */}
              <SeekBar key={video.url} time={time} length={length} onSeek={onSeek} onDrag={onDrag} className="mt-4" />
              <div className={`mt-2 flex justify-between text-[11px] tabular-nums text-white/70 ${HIDE_WHEN_SHORT}`}>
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
        // A thin scrollbar for a mouse or trackpad; none on touch screens
        <div
          ref={strip}
          className={cn(
            'overflow-x-auto pb-4 [scrollbar-width:none] [@media(pointer:fine)]:[scrollbar-color:rgba(255,255,255,0.25)_transparent] [@media(pointer:fine)]:[scrollbar-width:thin]',
            HIDE_WHEN_SHORT,
          )}
        >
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
      <p className={`pb-3 text-center text-[11.5px] text-white/45 sm:hidden ${HIDE_WHEN_SHORT}`} aria-hidden>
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
  failed,
  speed,
  controls,
  onToggle,
  onMute,
  onSeek,
  onDrag,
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
          {/* vh first, for older browsers without dvh */}
          <div
            className="relative h-[min(58vh,560px)] overflow-hidden rounded-3xl bg-black shadow-[0_28px_80px_rgba(0,0,0,0.55)] ring-1 ring-white/[0.12] supports-[height:1dvh]:h-[min(58dvh,560px)]"
            onClick={failed ? onToggle : onControls}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={video.thumb}
              alt=""
              aria-hidden
              className="absolute inset-0 h-full w-full scale-110 object-cover opacity-60 blur-2xl"
            />
            {media}
            {/* Also shown while one of its buttons has keyboard focus */}
            <div
              className={cn(
                'absolute inset-0 transition-opacity duration-300 has-[:focus-visible]:opacity-100',
                shown ? 'opacity-100' : 'pointer-events-none opacity-0',
              )}
            >
              <div className="absolute inset-0 bg-black/30" />
              {failed && <LoadFailed className="absolute inset-x-4 top-4" />}
              {/* Above the bottom bar, which reaches up to these buttons on short screens; only the buttons take taps */}
              <div className="pointer-events-none absolute inset-x-0 top-1/2 z-10 flex -translate-y-1/2 items-center justify-center gap-7">
                <GlassButton
                  label="Back 10 seconds"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSeekBy(-10);
                  }}
                  className={cn('h-[52px] w-[52px]', shown && 'pointer-events-auto')}
                >
                  <RotateCcw className="h-[22px] w-[22px]" />
                </GlassButton>
                <button
                  type="button"
                  aria-label={failed ? 'Try again' : playing ? 'Pause' : 'Play'}
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggle();
                  }}
                  className={cn(
                    'grid h-[72px] w-[72px] place-items-center rounded-full bg-white/[0.92] text-[#050407] shadow-[0_8px_30px_rgba(0,0,0,0.35)] transition hover:bg-white',
                    shown && 'pointer-events-auto',
                  )}
                >
                  {failed ? (
                    <RefreshCw className="h-7 w-7" />
                  ) : playing ? (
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
                  className={cn('h-[52px] w-[52px]', shown && 'pointer-events-auto')}
                >
                  <RotateCw className="h-[22px] w-[22px]" />
                </GlassButton>
              </div>
              <div
                className="absolute inset-x-0 bottom-0 bg-gradient-to-b from-transparent to-black/75 px-4 pb-3 pt-10"
                onClick={(e) => e.stopPropagation()}
              >
                <SeekBar key={video.url} time={time} length={length} onSeek={onSeek} onDrag={onDrag} />
                {/* Speed, sound and Full screen are the small pill and circles; an empty ::before makes each a 44 px
                    target for a thumb. Each one runs from 1 px above this row to 1 px above the bottom of the video,
                    and sideways into the 8 px gaps: sound from 1 px after the Speed pill, Full screen from 3 px
                    before its circle to 9 px after it. Chrome takes a point up to 1 px above or left of a box as on
                    it, so with these 1 px no two targets overlap, none covers the seek bar's own touch area (it ends
                    2 px above this row), and sound's does not reach the Speed pill. */}
                <div className="mt-2.5 flex items-center gap-2 text-xs tabular-nums">
                  <span>{formatDuration(time)}</span>
                  <span className="text-white/55">/ {formatDuration(length)}</span>
                  <button
                    type="button"
                    onClick={onSpeed}
                    aria-label={`Speed ${speed}×`}
                    className={cn(
                      'ml-auto h-7 rounded-full bg-white/[0.14] px-2.5 text-xs font-bold transition hover:bg-white/25',
                      BAR_BUTTON,
                      // Top, right, bottom, left: 44 px wide from the pill's right edge, or as wide as the pill (1.5×)
                      'before:[inset:-3px_0_-13px_min(0px,100%_-_44px)]',
                    )}
                  >
                    {speed}×
                  </button>
                  <button
                    type="button"
                    onClick={onMute}
                    aria-label={muted ? 'Turn sound on' : 'Turn sound off'}
                    className={cn(
                      'grid h-8 w-8 place-items-center rounded-full transition hover:bg-white/10',
                      BAR_BUTTON,
                      'before:inset-[-1px_-5px_-11px_-7px]', // top, right, bottom, left
                    )}
                  >
                    {muted ? <VolumeX className="h-[17px] w-[17px]" /> : <Volume2 className="h-[17px] w-[17px]" />}
                  </button>
                  <button
                    type="button"
                    onClick={onFullscreen}
                    aria-label="Full screen"
                    className={cn(
                      'grid h-8 w-8 place-items-center rounded-full transition hover:bg-white/10',
                      BAR_BUTTON,
                      'before:inset-[-1px_-9px_-11px_-3px]', // top, right, bottom, left
                    )}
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
                  // replace: the player's own history entry gives way to the product page, so Back from there
                  // returns to this page in one step
                  return id !== currentProduct ? (
                    <Link
                      key={id}
                      href={productHref(id)}
                      replace
                      className={cn(box, 'transition hover:bg-white/[0.1]')}
                    >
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
  // replace: the player's own history entry gives way to the product page (see LiveLayout)
  return link ? (
    <Link href={productHref(id)} replace className="flex min-w-0 items-center gap-2.5">
      {inner}
    </Link>
  ) : (
    <div className="flex min-w-0 items-center gap-2.5">{inner}</div>
  );
}

function KindTag({ video, label, className }: { video: GalleryVideo; label?: string; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex h-[26px] items-center gap-1.5 rounded-full bg-black/35 px-2.5 text-[11.5px] font-semibold tracking-[0.02em] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.2)] backdrop-blur-xl',
        className,
      )}
    >
      {video.kind === 'live' && <span className="h-1.5 w-1.5 rounded-full bg-[#ff3b30]" aria-hidden />}
      {label ?? (video.kind === 'review' ? 'Customer review' : `${VIDEO_KIND_LABEL[video.kind]} video`)}
    </span>
  );
}

/** A thin bar to jump through the video, by tapping or dragging, or with the arrow keys once it has focus */
function SeekBar({
  time,
  length,
  onSeek,
  onDrag,
  className,
}: {
  time: number;
  length: number;
  onSeek: (ratio: number) => void;
  /** A drag started (true) or ended (false) */
  onDrag: (dragging: boolean) => void;
  className?: string;
}) {
  const seek = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    onSeek(Math.min(Math.max((e.clientX - box.left) / box.width, 0), 1));
  };
  // Taps and drags here only seek: the story card behind must not take them as a tap or a swipe
  const stop = (e: { stopPropagation: () => void }) => e.stopPropagation();
  return (
    <div
      role="slider"
      aria-label="Seek"
      aria-valuemin={0}
      aria-valuemax={Math.round(length)}
      aria-valuenow={Math.round(time)}
      aria-valuetext={`${formatDuration(time)} of ${formatDuration(length)}`}
      tabIndex={0}
      className={cn('relative -my-2 cursor-pointer touch-none py-2', className)}
      onClick={stop}
      onTouchStart={stop}
      onTouchEnd={stop}
      onPointerDown={(e) => {
        e.stopPropagation();
        e.currentTarget.setPointerCapture(e.pointerId);
        onDrag(true);
        seek(e);
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) seek(e);
      }}
      onPointerUp={() => onDrag(false)}
      onPointerCancel={() => onDrag(false)}
      onLostPointerCapture={() => onDrag(false)}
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

function CenterState({ playing, waiting, failed }: { playing: boolean; waiting: boolean; failed: boolean }) {
  if (failed) {
    return (
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2.5 px-4">
        <span className="grid h-16 w-16 place-items-center rounded-full bg-black/35 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.2)] backdrop-blur-xl">
          <RefreshCw className="h-6 w-6" />
        </span>
        <LoadFailed />
      </div>
    );
  }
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

/** Shown when the video could not load; a tap tries again */
function LoadFailed({ className }: { className?: string }) {
  return (
    <p
      role="alert"
      className={cn(
        'pointer-events-none text-center text-[13px] font-medium leading-snug [text-shadow:0_1px_10px_rgba(0,0,0,0.6)]',
        className,
      )}
    >
      Couldn&apos;t load. Tap to try again.
    </p>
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
