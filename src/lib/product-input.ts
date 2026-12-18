// Checks the product data the admin panel sends before it is saved.

export type ProductInput = {
  name: string;
  description: string;
  variants: Record<string, string[]>;
  imglink: string;
  moreImages: string[];
  quantity: number;
  price: number;
  offerPrice: number | null;
  type: string;
  deliveryTime: string;
  active?: boolean;
  sortOrder?: number;
};

export type ParseResult = { ok: true; data: ProductInput } | { ok: false; error: string };

export const LINKED_IMAGE_ERROR = 'Please upload the photo instead of pasting a link from another site.';

const MAX_IMAGES = 100;

function text(value: unknown, max: number) {
  return typeof value === 'string' && value.trim() && value.length <= max ? value.trim() : null;
}

function toNumber(value: unknown) {
  if (typeof value === 'number') return value;
  if (typeof value === 'string' && value.trim()) return Number(value);
  return NaN;
}

// The bucket's public address: R2_PUBLIC_URL, and the bucket's r2.dev address (also used by builds without it).
const SHOP_BUCKET_URL = 'https://pub-eb71238d18534cf6afe3735eac0beddc.r2.dev';

function r2Bases() {
  return [process.env.R2_PUBLIC_URL, SHOP_BUCKET_URL]
    .filter((url): url is string => Boolean(url))
    .map((url) => url.replace(/\/+$/, ''));
}

/**
 * Images must be on the shop's R2 bucket (uploaded in the admin panel, or gallery photos) or be one of the
 * site's own files. `keep` lists URLs the product already has, which stay allowed even if the bucket's
 * address changes later.
 */
function allowedImage(url: string, keep: Set<string>) {
  if (keep.has(url)) return true;
  if (r2Bases().some((base) => url.startsWith(`${base}/`))) return true;
  return url.startsWith('/') && !url.startsWith('//');
}

export function parseProductInput(body: unknown, keepImages: string[] = []): ParseResult {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { ok: false, error: 'Invalid request' };
  const b = body as Record<string, unknown>;
  const keep = new Set(keepImages);

  const name = text(b.name, 200);
  if (!name) return { ok: false, error: 'Please enter a product name (up to 200 characters).' };
  const description = text(b.description, 10000);
  if (!description) return { ok: false, error: 'Please enter a description.' };
  const type = text(b.type, 50);
  if (!type) return { ok: false, error: 'Please choose Pre-Order or Stock.' };
  const deliveryTime = text(b.deliveryTime, 200);
  if (!deliveryTime) return { ok: false, error: 'Please enter the delivery time.' };

  const price = toNumber(b.price);
  if (!Number.isFinite(price) || price <= 0) return { ok: false, error: 'The price must be more than 0.' };

  // An empty offer price, or 0, means "no offer".
  let offerPrice: number | null = null;
  if (b.offerPrice !== undefined && b.offerPrice !== null && b.offerPrice !== '' && toNumber(b.offerPrice) !== 0) {
    offerPrice = toNumber(b.offerPrice);
    if (!Number.isFinite(offerPrice) || offerPrice <= 0 || offerPrice >= price) {
      return { ok: false, error: 'The offer price must be more than 0 and less than the price.' };
    }
  }

  const quantity = toNumber(b.quantity);
  if (!Number.isInteger(quantity) || quantity < 0) {
    return { ok: false, error: 'The quantity must be a whole number, 0 or more.' };
  }

  const imglink = typeof b.imglink === 'string' ? b.imglink.trim() : '';
  if (!imglink) return { ok: false, error: 'Please add a main image.' };
  if (!allowedImage(imglink, keep)) return { ok: false, error: LINKED_IMAGE_ERROR };

  // Stored as a list, empty when there are none (a Json null needs special handling in Prisma).
  let moreImages: string[] = [];
  if (b.moreImages !== undefined && b.moreImages !== null) {
    if (!Array.isArray(b.moreImages) || b.moreImages.some((u) => typeof u !== 'string')) {
      return { ok: false, error: 'Invalid additional images.' };
    }
    const urls = (b.moreImages as string[]).map((u) => u.trim()).filter(Boolean);
    if (urls.length > MAX_IMAGES) return { ok: false, error: `Use at most ${MAX_IMAGES} additional images.` };
    if (urls.some((u) => !allowedImage(u, keep))) return { ok: false, error: LINKED_IMAGE_ERROR };
    moreImages = urls;
  }

  const variants: Record<string, string[]> = {};
  if (b.variants !== undefined && b.variants !== null) {
    if (typeof b.variants !== 'object' || Array.isArray(b.variants)) return { ok: false, error: 'Invalid variants.' };
    for (const [rawKey, rawValues] of Object.entries(b.variants as Record<string, unknown>)) {
      const key = rawKey.trim();
      const values = (Array.isArray(rawValues) ? rawValues : [rawValues])
        .filter((v): v is string => typeof v === 'string')
        .map((v) => v.trim())
        .filter(Boolean);
      if (!key || values.length === 0) continue;
      if (key.length > 50 || values.length > 50 || values.some((v) => v.length > 100)) {
        return { ok: false, error: 'Variant names and options must be short (up to 50 options).' };
      }
      variants[key] = values;
    }
  }

  const data: ProductInput = {
    name,
    description,
    variants,
    imglink,
    moreImages,
    quantity,
    price,
    offerPrice,
    type,
    deliveryTime,
  };

  if (typeof b.active === 'boolean') data.active = b.active;
  if (b.sortOrder !== undefined && b.sortOrder !== null && b.sortOrder !== '') {
    const sortOrder = toNumber(b.sortOrder);
    if (!Number.isInteger(sortOrder)) return { ok: false, error: 'The sort order must be a whole number.' };
    data.sortOrder = sortOrder;
  }

  return { ok: true, data };
}

/** MongoDB ids are 24 hex characters; anything else can't be a product. */
export function isProductId(id: string) {
  return /^[0-9a-f]{24}$/i.test(id);
}
