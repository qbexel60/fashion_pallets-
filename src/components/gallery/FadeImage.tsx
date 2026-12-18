'use client';

import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import Image, { type ImageProps } from 'next/image';
import { cn } from '@/lib/utils';

/**
 * An R2 image. It shows as soon as the browser has it, straight from the page's HTML, without waiting for the
 * page's scripts. One that is still loading once the page is running (further down the page, after "Show more",
 * on another page of the site) fades in when it has loaded, or when it fails, so it never stays hidden.
 */
export default function FadeImage({ className, alt, src, priority, ...props }: Omit<ImageProps, 'onLoad' | 'onError'>) {
  const ref = useRef<HTMLImageElement>(null);
  const [waiting, setWaiting] = useState(false);
  const show = useCallback(() => setWaiting(false), []);

  // A photo that fails to load shows anyway, as its empty frame (next/image then shows its alt text). Listened to
  // here rather than through next/image's onError, which would make it set every image's src again on mount.
  useLayoutEffect(() => {
    const img = ref.current;
    img?.addEventListener('error', show);
    return () => img?.removeEventListener('error', show);
  }, [show]);

  useLayoutEffect(() => {
    const img = ref.current;
    // Nothing of it on screen yet: hide it until it has loaded. One already showing, even in part, stays.
    // Priority images are the first the customer sees: they never wait for a fade.
    if (img && !priority && !img.complete && !img.naturalWidth) setWaiting(true);
  }, [src, priority]);

  return (
    <Image
      {...props}
      ref={ref}
      src={src}
      alt={alt}
      priority={priority}
      unoptimized
      onLoad={show}
      className={cn('transition-[opacity,transform] duration-700 ease-out', waiting && 'opacity-0', className)}
    />
  );
}
