'use client';

import { useState } from 'react';
import Image, { type ImageProps } from 'next/image';
import { cn } from '@/lib/utils';

/** An R2 image that fades in once it has loaded. */
export default function FadeImage({ className, alt, ...props }: ImageProps) {
  const [loaded, setLoaded] = useState(false);
  return (
    <Image
      {...props}
      alt={alt}
      unoptimized
      onLoad={() => setLoaded(true)}
      className={cn(
        'transition-[opacity,transform] duration-700 ease-out',
        loaded ? 'opacity-100' : 'opacity-0',
        className,
      )}
    />
  );
}
