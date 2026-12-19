import { HERO_IMAGES, type HeroName, type HeroVariant } from '@/assets/hero';

type Props = { name: HeroName; alt: string; sizes: string; className: string };

const srcSet = (variants: HeroVariant[], format: 'avif' | 'webp') =>
  variants.map((variant) => `${variant[format]} ${variant.width}w`).join(', ');

/**
 * One of the home hero's floating pictures: AVIF, or WebP where AVIF isn't supported (Safari before 16, UC Browser),
 * in the width that `sizes` needs on this screen. It loads lazily, as next/image did: that is what keeps the layout
 * hidden on this screen (mobile or desktop) from downloading its pictures. They are decorative, with alt="": no
 * style="color: transparent" to hide an alt text while loading.
 */
export default function HeroImage({ name, alt, sizes, className }: Props) {
  const variants = HERO_IMAGES[name];
  const largest = variants[variants.length - 1];
  return (
    // display: contents, so the <img> is laid out exactly as when it was the direct child
    <picture className="contents">
      <source type="image/avif" srcSet={srcSet(variants, 'avif')} sizes={sizes} />
      <img
        src={variants[1].webp}
        srcSet={srcSet(variants, 'webp')}
        sizes={sizes}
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
