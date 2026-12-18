// The home hero's pictures, pre-rendered by scripts/build-hero-images.mjs. Static imports are served from
// /_next/static/media under content-hashed names, with a one-year immutable cache.
import type { StaticImageData } from 'next/image';
import bag320Avif from './bag-320.avif';
import bag320Webp from './bag-320.webp';
import bag480Avif from './bag-480.avif';
import bag480Webp from './bag-480.webp';
import bag640Avif from './bag-640.avif';
import bag640Webp from './bag-640.webp';
import makeup320Avif from './makeup-320.avif';
import makeup320Webp from './makeup-320.webp';
import makeup480Avif from './makeup-480.avif';
import makeup480Webp from './makeup-480.webp';
import makeup640Avif from './makeup-640.avif';
import makeup640Webp from './makeup-640.webp';
import shoe240Avif from './shoe-240.avif';
import shoe240Webp from './shoe-240.webp';
import shoe320Avif from './shoe-320.avif';
import shoe320Webp from './shoe-320.webp';
import shoe480Avif from './shoe-480.avif';
import shoe480Webp from './shoe-480.webp';
import watch240Avif from './watch-240.avif';
import watch240Webp from './watch-240.webp';
import watch320Avif from './watch-320.avif';
import watch320Webp from './watch-320.webp';
import watch480Avif from './watch-480.avif';
import watch480Webp from './watch-480.webp';

export type HeroName = 'bag' | 'makeup' | 'shoe' | 'watch';
export type HeroVariant = { width: number; height: number; avif: string; webp: string };

// The size is read from the WebP file: Turbopack (next dev) can't read AVIF headers and reports every AVIF as 100x100
const variant = (avif: StaticImageData, webp: StaticImageData): HeroVariant => ({
  width: webp.width,
  height: webp.height,
  avif: avif.src,
  webp: webp.src,
});

/** Each picture in three widths, smallest first, as an AVIF and a WebP file of the same size */
export const HERO_IMAGES: Record<HeroName, HeroVariant[]> = {
  bag: [variant(bag320Avif, bag320Webp), variant(bag480Avif, bag480Webp), variant(bag640Avif, bag640Webp)],
  makeup: [
    variant(makeup320Avif, makeup320Webp),
    variant(makeup480Avif, makeup480Webp),
    variant(makeup640Avif, makeup640Webp),
  ],
  shoe: [variant(shoe240Avif, shoe240Webp), variant(shoe320Avif, shoe320Webp), variant(shoe480Avif, shoe480Webp)],
  watch: [
    variant(watch240Avif, watch240Webp),
    variant(watch320Avif, watch320Webp),
    variant(watch480Avif, watch480Webp),
  ],
};
