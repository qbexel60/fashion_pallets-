/** Shown when a product has no image (e.g. its old image was removed). */
export const NO_IMAGE = '/images/no-image.svg';

export function imageOrPlaceholder(url: string | null | undefined) {
  return url && url.trim() && !isRemovedImageHost(url) ? url : NO_IMAGE;
}

// Images on these hosts were removed from the site (ImgBB / Imgur). Products may
// still have such links saved in the database; they are treated as "no image".
const REMOVED_HOST = /^https?:\/\/([a-z0-9-]+\.)*(ibb\.co(\.com)?|imgur\.com|imgbb\.com)\//i;

export function isRemovedImageHost(url: unknown) {
  return typeof url === 'string' && REMOVED_HOST.test(url.trim());
}

/** Returns the product with removed-host image links taken out. */
export function withoutRemovedImages<T extends { imglink?: unknown; moreImages?: unknown }>(product: T): T {
  if (!product || typeof product !== 'object') return product;
  return {
    ...product,
    imglink: isRemovedImageHost(product.imglink) ? '' : product.imglink,
    moreImages: Array.isArray(product.moreImages)
      ? product.moreImages.filter((url) => !isRemovedImageHost(url))
      : product.moreImages,
  };
}
