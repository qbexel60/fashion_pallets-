'use client';

import { useLayoutEffect, useRef, type CSSProperties } from 'react';
import { cn } from '@/lib/utils';

// As next/image draws them: the alt text stays hidden while the image loads
const STYLE: CSSProperties = { color: 'transparent' };
const FILL_STYLE: CSSProperties = {
  position: 'absolute',
  height: '100%',
  width: '100%',
  left: 0,
  top: 0,
  right: 0,
  bottom: 0,
  color: 'transparent',
};

type Props = {
  src: string;
  /** Other widths of the same image ("<url> 320w, <url> 600w"); `sizes` then says how wide it shows */
  srcSet?: string;
  sizes?: string;
  alt: string;
  /** Fills its parent, which is positioned; otherwise give width and height */
  fill?: boolean;
  width?: number;
  height?: number;
  /** One of the first on screen: loads at once instead of when it nears the screen, and shows without a fade */
  priority?: boolean;
  fetchPriority?: 'high' | 'low' | 'auto';
  className?: string;
};

/**
 * After an <img> failed: when it was a copy from its srcset (the 320px one, say), the browser loads the picture in
 * src instead. False when there was nothing else to try.
 */
export function trySrcInstead(img: HTMLImageElement) {
  if (!img.hasAttribute('srcset') || !img.currentSrc || img.currentSrc === img.src) return false;
  img.removeAttribute('srcset');
  img.removeAttribute('sizes');
  return true;
}

/**
 * A gallery image: a plain <img>, so it can carry the photo's own small copy in its srcset. It shows as soon as the
 * browser has it, straight from the page's HTML, without waiting for the page's scripts. One still loading once
 * the page is running (further down, after "Show more", on another page of the site) fades in when it has loaded.
 * One that fails never stays hidden: it shows its empty frame and its alt text, after trying the picture in src
 * when it was another copy from its srcset that failed (also when that happened before the page's scripts ran).
 */
export default function FadeImage({
  src,
  srcSet,
  sizes,
  alt,
  fill,
  width,
  height,
  priority,
  fetchPriority,
  className,
}: Props) {
  const ref = useRef<HTMLImageElement>(null);

  // Attributes set here rather than through React state, so a hundred images don't re-render the page
  useLayoutEffect(() => {
    const img = ref.current;
    if (!img) return;
    const show = () => img.removeAttribute('data-wait');
    const fail = () => {
      if (trySrcInstead(img)) return;
      show();
      img.style.removeProperty('color');
    };
    if (img.complete && img.currentSrc) {
      // Already here, or it failed before the page's scripts ran (one that has not started loading has no
      // currentSrc, whatever a browser says of it being complete)
      show();
      if (!img.naturalWidth) fail();
    } else if (img.naturalWidth) {
      // Already showing in part: it stays
      show();
    } else if (!priority) {
      // Nothing of it on screen yet: hidden until it has loaded, then it fades in. The first ones on screen don't
      // wait; one already waiting (its list was only settled after it was added) keeps its fade, as before.
      img.setAttribute('data-wait', '');
    }
    img.addEventListener('load', show);
    img.addEventListener('error', fail);
    return () => {
      img.removeEventListener('load', show);
      img.removeEventListener('error', fail);
    };
  }, [src, priority]);

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={ref}
      src={src}
      srcSet={srcSet}
      sizes={sizes}
      alt={alt}
      width={fill ? undefined : width}
      height={fill ? undefined : height}
      loading={priority ? undefined : 'lazy'}
      fetchPriority={fetchPriority}
      decoding="async"
      style={fill ? FILL_STYLE : STYLE}
      // Starts its fade at 1%, not 0, so the browser counts it as painted when the fade starts
      className={cn('transition-[opacity,transform] duration-700 ease-out data-[wait]:opacity-[0.01]', className)}
    />
  );
}
