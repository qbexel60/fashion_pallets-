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

export type GalleryProduct = { id: string; name: string; month: string };

export type ProductSummary = GalleryProduct & {
  cover: GalleryPhoto;
  real: number;
  reviews: number;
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

/** "2026-09-04" -> "4 Sep 2026" */
export function formatDate(date: string) {
  const [y, m, d] = date.split('-');
  return d ? `${Number(d)} ${MONTHS[Number(m) - 1]} ${y}` : date;
}

/** plural(1, 'review') -> "1 review", plural(3, 'review') -> "3 reviews" */
export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export const productHref = (id: string) => `/gallery/product/${id}`;
