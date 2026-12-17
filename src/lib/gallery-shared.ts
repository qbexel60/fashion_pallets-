// Gallery types and formatting, safe to use in client components (no photo data here).

export type GalleryKind = 'preOrdered' | 'real' | 'reviews';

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

export const GALLERY_CATEGORIES = ['shoes', 'bags', 'kitchen-decor', 'makeup'] as const;
/** A product's type, for the gallery's type buttons */
export type GalleryCategory = (typeof GALLERY_CATEGORIES)[number];

export const CATEGORY_LABEL: Record<GalleryCategory, string> = {
  shoes: 'Shoes',
  bags: 'Bags',
  'kitchen-decor': 'Kitchen & Decor',
  makeup: 'Make up',
};

export type ProductSummary = GalleryProduct & {
  cover: GalleryPhoto;
  real: number;
  reviews: number;
  /** Null for products of none of the types, such as watches */
  category: GalleryCategory | null;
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
