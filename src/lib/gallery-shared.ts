// Gallery types and formatting, safe to use in client components (no photo data here).

export type GalleryKind = 'preOrdered' | 'real' | 'reviews';

/** The gallery's tabs: the three photo kinds, then videos */
export type GallerySection = GalleryKind | 'videos';

export const VIDEO_KINDS = ['preOrder', 'real', 'review', 'live'] as const;
export type VideoKind = (typeof VIDEO_KINDS)[number];

export type GalleryVideo = {
  /** MP4, ready to stream */
  url: string;
  /** Cover image, 720px wide */
  poster: string;
  /** Small cover image for grids, 360px wide */
  thumb: string;
  width: number;
  height: number;
  /** Length in seconds */
  duration: number;
  /** YYYY-MM-DD, the day it was posted */
  date: string;
  kind: VideoKind;
  /** IDs of the products in the video */
  products?: string[];
  /** What the video shows, e.g. "Tea pot unboxing live" */
  title?: string;
};

export const VIDEO_KIND_LABEL: Record<VideoKind, string> = {
  preOrder: 'Pre-order',
  real: 'Real',
  review: 'Review',
  live: 'Live',
};

/** 75 -> "1:15", 3725 -> "1:02:05" */
export function formatDuration(seconds: number) {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const pad = (n: number) => String(n).padStart(2, '0');
  return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`;
}

/** The name a video goes by in lists: its product's, or its own title when it shows several products or none */
export function videoName(video: GalleryVideo, names: Record<string, string>) {
  const ids = (video.products ?? []).filter((id) => names[id]);
  if (ids.length === 1) return names[ids[0]];
  return video.title || ids.map((id) => names[id]).join(' + ') || 'Fashion Palette BD';
}

/** Videos on a product's page: pre-order first, then real, reviews and lives; newest first within each */
export function productVideoOrder(videos: GalleryVideo[]) {
  return [...videos].sort(
    (a, b) => VIDEO_KINDS.indexOf(a.kind) - VIDEO_KINDS.indexOf(b.kind) || b.date.localeCompare(a.date),
  );
}

export type GalleryPhoto = {
  /** Full-size image (max 1600px) */
  url: string;
  /** Small image for grids (600px wide) */
  thumb: string;
  width: number;
  height: number;
  /** YYYY-MM-DD, for real pictures and reviews */
  date?: string;
  /** IDs of the products in the photo */
  products?: string[];
};

/**
 * A gallery photo's thumbnail; its 320px copy sits beside it as <hash>-s.webp and its 500px copy as <hash>-m.webp.
 * Video thumbnails have neither.
 */
const PHOTO_THUMB = /\/gallery\/(?:preOrdered|real|reviews)\/[^/]+-thumb\.webp$/;

/** The 320px copy of a gallery photo's thumbnail, for small pictures; any other image as it is */
export const smallPhoto = (thumb: string) =>
  PHOTO_THUMB.test(thumb) ? thumb.replace(/-thumb\.webp$/, '-s.webp') : thumb;

/** The 500px copy of a gallery photo's thumbnail, for the photo grids on phones; any other image as it is */
export const mediumPhoto = (thumb: string) =>
  PHOTO_THUMB.test(thumb) ? thumb.replace(/-thumb\.webp$/, '-m.webp') : thumb;

/**
 * How wide a photo's copy made `size`px wide (320, 500 or 600, the thumbnail) is. A photo narrower than that kept its
 * own width (two of them are narrower than 600px, one than 500px, none than 320px). But a photo's `width` is that of
 * its full-size image, at most 1600px tall: a photo cut down to that height (a long screenshot) was narrowed with it,
 * and its copies, made from the original, are full width. That takes the original of every photo 1600px tall to be
 * 600px wide or more. One narrower (none so far) has copies only as wide as itself, which its srcset then says are
 * wider: the browser still gets all the pixels there are, at times from the 500px copy where the thumbnail, as wide,
 * has a little more quality.
 */
export const copyWidth = (photo: { width: number; height: number }, size: number) =>
  photo.height >= 1600 ? size : Math.min(size, photo.width || size);

/**
 * A photo's 320px and 500px copies and its 600px thumbnail, as an <img> srcset. With `sizes` saying how wide the
 * photo shows (croppedSizes for one its box crops), the browser loads the smallest copy that is sharp enough: the
 * 320px one on computers at 1x and on 360px-wide phones at 2x, the 500px one in the two columns of most phones at
 * 1.75x-3x (tiles 158-184px wide, drawn with 322-497 device pixels) and on tablets, the 600px one on wider or sharper
 * screens. Undefined when there are no copies.
 */
export function photoSrcSet(photo: { thumb: string; width: number; height: number }) {
  if (!PHOTO_THUMB.test(photo.thumb)) return undefined;
  const width = (size: number) => copyWidth(photo, size);
  // A 500px copy as wide as the thumbnail adds nothing, so it is left out then
  const medium = width(500) < width(600) ? `, ${mediumPhoto(photo.thumb)} ${width(500)}w` : '';
  return `${smallPhoto(photo.thumb)} ${width(320)}w${medium}, ${photo.thumb} ${width(600)}w`;
}

/**
 * The `sizes` of a box that object-cover fills with the photo, made to say how wide the photo is drawn. A photo wider
 * than the box (width / height over `boxAspect`) is enlarged until it is as tall as the box, its sides cut off, so it
 * is drawn wider than the box: a square one in a 4:5 box 1.25 times as wide. Each width in `sizes` (the length or
 * calc() that ends each entry) is multiplied by that, so the browser picks a copy sharp enough for the photo as drawn:
 * a square cover on a 375px phone at 3x is drawn with 621 device pixels, which the 500px copy picked for its box
 * would be stretched over. A photo at most a tenth wider than its box keeps the box's `sizes`: the copy picked for
 * the box is then enlarged by at most that much, which does not show, where the browser would often load the next,
 * much bigger copy instead.
 */
export function croppedSizes(sizes: string, photo: { width: number; height: number }, boxAspect: number) {
  const zoom =
    photo.width > 0 && photo.height > 0 ? Math.round((photo.width / photo.height / boxAspect) * 100) / 100 : 1;
  return zoom > 1.1 ? sizes.replace(/(\d+px|calc\([^,]*\))(?=,|$)/g, `calc($1 * ${zoom})`) : sizes;
}

export type GalleryProduct = {
  id: string;
  name: string;
  /** Latest pre-order month, YYYY-MM */
  month: string;
  /** Every pre-order month, oldest first, when it was pre-ordered more than once */
  months?: string[];
  /** Other names it was pre-ordered under */
  otherNames?: string[];
  /** Old IDs that now point to this product */
  aliases?: string[];
};

export const GALLERY_CATEGORIES = ['shoes', 'bags', 'watches', 'kitchen-decor', 'makeup'] as const;
/** A product's type, for the gallery's type buttons. Every product has one. */
export type GalleryCategory = (typeof GALLERY_CATEGORIES)[number];

export const CATEGORY_LABEL: Record<GalleryCategory, string> = {
  shoes: 'Shoes',
  bags: 'Bags',
  watches: 'Watches',
  'kitchen-decor': 'Kitchen & Decor',
  makeup: 'Makeup & Essentials',
};

export type ProductSummary = GalleryProduct & {
  cover: GalleryPhoto;
  real: number;
  reviews: number;
  category: GalleryCategory;
};

export const KIND_LABEL: Record<GalleryKind, string> = {
  preOrdered: 'Pre-order photo',
  real: 'Real picture',
  reviews: 'Customer review',
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2026-07" -> "Jul 2026" */
export function formatMonth(month: string) {
  const [y, m] = month.split('-');
  return m ? `${MONTHS[Number(m) - 1]} ${y}` : month;
}

/** Every month a product was pre-ordered, oldest first, e.g. ["Jun 2025", "Jul 2026"] */
export const preOrderMonths = (product: GalleryProduct) => (product.months ?? [product.month]).map(formatMonth);

/** True when the search text matches the product's name or a name it was pre-ordered under */
export const matchesProduct = (product: GalleryProduct, query: string) =>
  [product.name, ...(product.otherNames ?? [])].some((name) => name.toLowerCase().includes(query));

/** Every name a product was pre-ordered under, lowercased, for searching photos by product */
export const searchName = (product: { name: string; otherNames?: string[] }) =>
  [product.name, ...(product.otherNames ?? [])].join(' | ').toLowerCase();

/** "2026-09-04" -> "4 Sep 2026" */
export function formatDate(date: string) {
  const [y, m, d] = date.split('-');
  return d ? `${Number(d)} ${MONTHS[Number(m) - 1]} ${y}` : date;
}

/** plural(1, 'review') -> "1 review", plural(3, 'review') -> "3 reviews" */
export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export const productHref = (id: string) => `/gallery/product/${id}`;

export const SORT_ORDERS = ['newest', 'oldest', 'most-sold', 'least-sold'] as const;
export type SortOrder = (typeof SORT_ORDERS)[number];

export const SORT_LABEL: Record<SortOrder, string> = {
  newest: 'Newest',
  oldest: 'Oldest',
  'most-sold': 'Most sold',
  'least-sold': 'Least sold',
};

/** How well a product sold, going by its real pictures and customer reviews */
export const soldCount = (product: { real: number; reviews: number }) => product.real + product.reviews;

/**
 * Products in the chosen order. They come newest first.
 * Most sold puts newer products first among equals; least sold is its exact reverse, so new pre-orders
 * that have no real pictures or reviews yet come after older products with none.
 */
export function sortProducts(products: ProductSummary[], order: SortOrder): ProductSummary[] {
  switch (order) {
    case 'newest':
      return products;
    case 'oldest':
      return [...products].sort((a, b) => a.month.localeCompare(b.month));
    case 'most-sold':
      return [...products].sort((a, b) => soldCount(b) - soldCount(a));
    case 'least-sold':
      return sortProducts(products, 'most-sold').reverse();
  }
}

/**
 * Real pictures or reviews in the chosen order. They come newest first.
 * By sales, a product's photos stay together, newest first, and photos of no product go last;
 * among equals, most sold puts newer products first and least sold older ones.
 * `sold` is product id -> soldCount.
 */
export function sortPhotos(photos: GalleryPhoto[], order: SortOrder, sold: Record<string, number>): GalleryPhoto[] {
  if (order === 'newest') return photos;
  if (order === 'oldest') return [...photos].reverse();
  const sign = order === 'most-sold' ? -1 : 1;
  // A photo of several products goes with the one that sold best
  const keyed = photos.map((photo) => ({
    photo,
    id: (photo.products ?? []).reduce<string | undefined>(
      (best, id) => (best === undefined || (sold[id] ?? 0) > (sold[best] ?? 0) ? id : best),
      undefined,
    ),
  }));
  keyed.sort((a, b) => {
    if (!a.id || !b.id) return Number(!a.id) - Number(!b.id);
    return sign * ((sold[a.id] ?? 0) - (sold[b.id] ?? 0) || a.id.localeCompare(b.id));
  });
  return keyed.map((k) => k.photo);
}
