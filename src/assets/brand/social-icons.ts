// The home page's social icons, which show at 80x80 CSS px: 80, 160 and 240 px copies of public/icons/*.png
// (sharp, stretched to square as the page always showed them, WebP quality 85). Static imports are served from
// /_next/static/media under content-hashed names, with a one-year immutable cache.
import type { StaticImageData } from 'next/image';
import facebook80 from './facebook-80.webp';
import facebook160 from './facebook-160.webp';
import facebook240 from './facebook-240.webp';
import instagram80 from './instagram-80.webp';
import instagram160 from './instagram-160.webp';
import instagram240 from './instagram-240.webp';
import tiktok80 from './tiktok-80.webp';
import tiktok160 from './tiktok-160.webp';
import tiktok240 from './tiktok-240.webp';
import whatsapp80 from './whatsapp-80.webp';
import whatsapp160 from './whatsapp-160.webp';
import whatsapp240 from './whatsapp-240.webp';

export type SocialIcon = { src: string; srcSet: string };

const icon = (...files: StaticImageData[]): SocialIcon => ({
  src: files[1].src,
  srcSet: files.map((file) => `${file.src} ${file.width}w`).join(', '),
});

export const SOCIAL_ICONS = {
  facebook: icon(facebook80, facebook160, facebook240),
  instagram: icon(instagram80, instagram160, instagram240),
  tiktok: icon(tiktok80, tiktok160, tiktok240),
  whatsApp: icon(whatsapp80, whatsapp160, whatsapp240),
};
