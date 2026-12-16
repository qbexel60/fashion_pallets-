/** Shown when a product has no image (e.g. its old image was removed). */
export const NO_IMAGE = '/images/no-image.svg';

export function imageOrPlaceholder(url: string | null | undefined) {
  return url && url.trim() ? url : NO_IMAGE;
}
