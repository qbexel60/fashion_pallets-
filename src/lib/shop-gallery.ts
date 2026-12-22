// Which gallery product a shop product is. Server-side only: it reads the gallery's lists.
import type { ShopProduct } from '@/components/products/shop';
import { galleryPhotos } from './gallery';

let idsByUrl: Map<string, string[]> | undefined;

/**
 * The gallery product that most of a shop product's photos show, or undefined when none is a gallery photo. Shop
 * products take their photos from the gallery (scripts/add-products.ts), so this needs no link of its own.
 */
export function galleryIdOf(product: ShopProduct): string | undefined {
  idsByUrl ??= new Map(
    [...galleryPhotos('preOrdered'), ...galleryPhotos('real')].map((photo) => [photo.url, photo.products ?? []]),
  );
  const votes = new Map<string, number>();
  for (const url of [product.imglink, ...product.moreImages]) {
    for (const id of idsByUrl.get(url) ?? []) votes.set(id, (votes.get(id) ?? 0) + 1);
  }
  return [...votes].sort(([, a], [, b]) => b - a)[0]?.[0];
}
