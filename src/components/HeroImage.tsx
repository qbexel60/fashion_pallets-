import { HERO_IMAGES, type HeroName } from '@/assets/hero';

type Props = { name: HeroName; alt: string; sizes: string; className: string };

/**
 * One of the home hero's floating pictures: AVIF in the width that `sizes` needs on this screen. Browsers without
 * AVIF (Safari before 16, UC Browser) get the middle width in WebP, whatever the screen: they are few, and the WebP
 * widths in the <img> as well made the home page's HTML too long to come in a connection's first round trip. It loads
 * lazily, as next/image did: that is what keeps the layout hidden on this screen (mobile or desktop) from downloading
 * its pictures. They are decorative, with alt="": no style="color: transparent" to hide an alt text while loading.
 */
export default function HeroImage({ name, alt, sizes, className }: Props) {
  const variants = HERO_IMAGES[name];
  const largest = variants[variants.length - 1];
  return (
    // display: contents, so the <img> is laid out exactly as when it was the direct child
    <picture className="contents">
      <source
        type="image/avif"
        srcSet={variants.map((variant) => `${variant.avif} ${variant.width}w`).join(', ')}
        sizes={sizes}
      />
      <img
        src={variants[1].webp}
        width={largest.width}
        height={largest.height}
        alt={alt}
        loading="lazy"
        decoding="async"
        className={className}
      />
    </picture>
  );
}
