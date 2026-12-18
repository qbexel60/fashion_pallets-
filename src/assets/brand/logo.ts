// The site logo for the header and footer, where it shows 100 CSS px wide: 100 and 200 px wide copies of
// public/logo/fashionpallet.webp (sharp, WebP quality 85) and the 256 px original itself, for screens above 2x.
// Static imports are served from /_next/static/media under content-hashed names, with a one-year immutable cache.
import logo100 from './logo-100.webp';
import logo200 from './logo-200.webp';
import logo256 from './logo-256.webp';

export const LOGO = {
  src: logo200.src,
  srcSet: [logo100, logo200, logo256].map((file) => `${file.src} ${file.width}w`).join(', '),
};
