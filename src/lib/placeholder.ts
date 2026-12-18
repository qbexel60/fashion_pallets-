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

// The public r2.dev address of the shop's Cloudflare R2 bucket, which every gallery URL already contains. Builds
// without R2_PUBLIC_URL, such as Vercel previews, still know it.
export const SHOP_BUCKET_HOST = 'pub-eb71238d18534cf6afe3735eac0beddc.r2.dev';

/**
 * The hosts next/image may load photos from: the host of R2_PUBLIC_URL (the bucket's r2.dev address or a custom
 * image domain) and the shop's bucket. next.config.ts allows exactly these in images.remotePatterns, so other
 * buckets can't use up the site's image quota.
 */
export function imageHosts(r2PublicUrl: string | undefined = process.env.R2_PUBLIC_URL): string[] {
  let r2Host: string | null = null;
  try {
    r2Host = r2PublicUrl ? new URL(r2PublicUrl).hostname : null;
  } catch {
    // A malformed R2_PUBLIC_URL adds no host.
  }
  return [...new Set([r2Host, SHOP_BUCKET_HOST].filter((host): host is string => Boolean(host)))];
}

/**
 * True when next/image can load `url` with the site's image settings (next.config.ts): a file on
 * this site ('/images/…') or an https link on one of `hosts` (imageHosts()). The image optimizer refuses
 * every other host, so such photos would show as broken images; the shop shows its placeholder instead.
 */
export function isShownImageUrl(url: unknown, hosts: readonly string[] = imageHosts()): url is string {
  if (typeof url !== 'string') return false;
  const value = url.trim();
  if (!value || isRemovedImageHost(value)) return false;
  if (value.startsWith('/')) return !value.startsWith('//');
  try {
    const { protocol, hostname } = new URL(value);
    return protocol === 'https:' && hosts.includes(hostname);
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
