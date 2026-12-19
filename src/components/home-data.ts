// The gallery data the home page sends to the browser, as the props of HomePage (a client component), in a short
// form: they come in the page's HTML, which has to fit in a connection's first round trip. File names come without
// the bucket's address, the lives' products once in a list the lives point into, and product ids without the part
// their names give. The page (on the server) makes the short form, the sections (in the browser) read it.
// Anything not named the usual way is sent as it is.
import { SHOP_BUCKET_HOST } from '@/lib/placeholder';
import type { GalleryKind, GalleryPhoto, GalleryVideo } from '@/lib/gallery-shared';

/** Where upload-gallery and upload-videos put the gallery's files */
const GALLERY = `https://${SHOP_BUCKET_HOST}/gallery/`;

/** The name `url` has between `prefix` and `suffix`, or `url` itself when it has none (a name has no "/") */
function shorten(url: string, prefix: string, suffix: string) {
  const name =
    url.startsWith(prefix) && url.endsWith(suffix) ? url.slice(prefix.length, url.length - suffix.length) : '';
  return name && !name.includes('/') ? name : url;
}

/** The URL `shorten` made `file` from (a URL always has a "/") */
const lengthen = (file: string, prefix: string, suffix: string) =>
  file.includes('/') ? file : `${prefix}${file}${suffix}`;

/** A showcase photo: its thumbnail's file name, width and height */
export type ShortPhoto = [file: string, width: number, height: number];

export const shortPhoto = (kind: GalleryKind, photo: GalleryPhoto): ShortPhoto => [
  shorten(photo.thumb, `${GALLERY}${kind}/`, '-thumb.webp'),
  photo.width,
  photo.height,
];

export const photoThumb = (kind: GalleryKind, [file]: ShortPhoto) =>
  lengthen(file, `${GALLERY}${kind}/`, '-thumb.webp');

/**
 * A live: its files' name (the video is <file>.mp4, its covers <file>-poster.webp and <file>-thumb.webp), width,
 * height, length in seconds, date, its products (indexes into the products sent with it) and title
 */
export type ShortLive = [
  file: string,
  width: number,
  height: number,
  duration: number,
  date: string,
  products: number[],
  title: string,
];

const VIDEOS = `${GALLERY}videos/`;

/** `video` in the short form, when it is a live named as upload-videos names them; `ids` are the products sent */
export function shortLive(video: GalleryVideo, ids: string[]): ShortLive | GalleryVideo {
  const file = shorten(video.url, VIDEOS, '.mp4');
  if (
    file === video.url ||
    video.kind !== 'live' ||
    video.poster !== `${VIDEOS}${file}-poster.webp` ||
    video.thumb !== `${VIDEOS}${file}-thumb.webp`
  )
    return video;
  const products = (video.products ?? []).map((id) => ids.indexOf(id));
  return [file, video.width, video.height, video.duration, video.date, products, video.title ?? ''];
}

/** The video a live came from; `ids` are those of the products sent with it */
export function fullLive(live: ShortLive | GalleryVideo, ids: string[]): GalleryVideo {
  if (!Array.isArray(live)) return live;
  const [file, width, height, duration, date, products, title] = live;
  const video: GalleryVideo = {
    url: `${VIDEOS}${file}.mp4`,
    poster: `${VIDEOS}${file}-poster.webp`,
    thumb: `${VIDEOS}${file}-thumb.webp`,
    width,
    height,
    duration,
    date,
    kind: 'live',
  };
  if (products.length) video.products = products.map((index) => ids[index]);
  if (title) video.title = title;
  return video;
}

/**
 * A product in the lives: its id, name and its cover's file name. An id that is its pre-order month followed by its
 * name in small letters (2026-08-premium-mary-jane-shoes, Premium mary Jane shoes) comes as that month, 202608.
 */
export type ShortProduct = [id: string | number, name: string, cover: string];

/** A name in small letters, its words joined by "-", as in product ids */
const words = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const COVERS = `${GALLERY}preOrdered/`;

export function shortProduct(id: string, name: string, cover: string): ShortProduct {
  const month = /^(\d{4})-(\d{2})-(.+)$/.exec(id);
  const short = month && typeof name === 'string' && month[3] === words(name) && !month[1].startsWith('0');
  return [
    short ? Number(month[1] + month[2]) : id,
    name,
    typeof cover === 'string' ? shorten(cover, COVERS, '-s.webp') : cover,
  ];
}

export function fullProduct([id, name, cover]: ShortProduct) {
  const month = String(id);
  return {
    id: typeof id === 'number' ? `${month.slice(0, 4)}-${month.slice(4)}-${words(name)}` : id,
    name,
    cover: typeof cover === 'string' ? lengthen(cover, COVERS, '-s.webp') : cover,
  };
}
