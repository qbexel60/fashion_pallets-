import { LOGO } from '@/assets/brand/logo';
import LayoutLink from './LayoutLink';

/**
 * The site logo linking home, in the header and the footer: 100x50 CSS px, in the width this screen needs. A plain
 * <img> of pre-sized static files (immutable cache, no optimizer round trip) and LayoutLink instead of next/image and
 * next/link: when the root layout used those directly, every page downloaded the home page's JavaScript.
 */
export default function LayoutLogo({ className }: { className: string }) {
  return (
    <LayoutLink href="/">
      {/* eslint-disable-next-line @next/next/no-img-element -- pre-sized static files, see above */}
      <img
        src={LOGO.src}
        srcSet={LOGO.srcSet}
        sizes="100px"
        width={100}
        height={50}
        alt="Fashion Palette BD"
        loading="lazy"
        decoding="async"
        className={className}
        style={{ color: 'transparent' }}
      />
    </LayoutLink>
  );
}
