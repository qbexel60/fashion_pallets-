/** Shown when a product has no image (e.g. its old image was removed). */
export const NO_IMAGE = '/images/no-image.svg';

/**
 * The image to show for a product photo: `url` when it is a site path or an https link, else the
 * placeholder. Half-typed or broken values (e.g. 'h', 'http://…') would make next/image fail.
 */
export function imageOrPlaceholder(url: string | null | undefined) {
  const value = url?.trim();
  return value && isImageLink(value) && !isRemovedImageHost(value) ? value : NO_IMAGE;
}

function isImageLink(value: string) {
  if (value.startsWith('/')) return !value.startsWith('//');
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}

// Public hosts of R2 buckets. next.config.ts lets next/image load these and the host of R2_PUBLIC_URL.
const R2_DEV_HOST = /^[a-z0-9-]+\.r2\.dev$/i;

/**
 * True when next/image can load `url` with the site's image settings (next.config.ts): a file on
 * this site ('/images/…') or an https link on an R2 host, i.e. any *.r2.dev bucket or `r2Host`
 * (the host of R2_PUBLIC_URL). Photos on other hosts would show as broken images.
 */
export function isShownImageUrl(url: unknown, r2Host?: string | null): url is string {
  if (typeof url !== 'string') return false;
  const value = url.trim();
  if (!value || isRemovedImageHost(value)) return false;
  if (value.startsWith('/')) return !value.startsWith('//');
  try {
    const { protocol, hostname } = new URL(value);
    return protocol === 'https:' && (R2_DEV_HOST.test(hostname) || (!!r2Host && hostname === r2Host.toLowerCase()));
  } catch {
    return false;
  }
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
