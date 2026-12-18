import { revalidatePath } from 'next/cache';
import prisma from './prisma';
import { imageHosts, isShownImageUrl } from './placeholder';
import type { ShopProduct } from '@/components/products/shop';

/**
 * The static shop pages (ISR) that show products: the Pre-Order tab, and the Stock tab that next.config.ts
 * serves for /products/list?tab=stock.
 */
export const SHOP_PAGES = ['/products/list', '/products/list/stock'];

/** Rebuilds every shop page on its next visit. The admin API calls it after each product change. */
export function refreshShopPages() {
  for (const page of SHOP_PAGES) {
    try {
      revalidatePath(page);
    } catch {
      // In dev, revalidatePath can be a no-op; ignore errors
    }
  }
}

/** Option groups as { name: [choices] }, without blank names, blank choices or repeats. */
function cleanVariants(raw: unknown): Record<string, string[]> {
  const groups: Record<string, string[]> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return groups;
  for (const [key, value] of Object.entries(raw)) {
    const name = key.trim();
    const choices = (Array.isArray(value) ? value : [value])
      .filter((choice): choice is string | number => typeof choice === 'string' || typeof choice === 'number')
      .map((choice) => String(choice).trim())
      .filter(Boolean);
    if (name && choices.length > 0) groups[name] = [...new Set(choices)];
  }
  return groups;
}

/**
 * The products shown in the shop, in the admin's sort order, with only the fields the shop uses.
 *
 * Hidden products (active = false) are left out here, on the server, so they never reach the
 * browser. Photos next/image can't load (other hosts, removed ImgBB/Imgur links, broken values) are
 * dropped, so the shop shows its placeholder instead of a broken image.
 *
 * Database errors are not caught on purpose: the page is static (ISR), so a failed refresh keeps
 * serving the last good copy instead of caching an empty shop.
 */
export async function getProducts(): Promise<ShopProduct[]> {
  const products = await prisma.product.findMany({
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
  });
  const hosts = imageHosts();

  return products
    .filter((product) => product.active !== false)
    .map((product) => {
      const more = Array.isArray(product.moreImages) ? product.moreImages : [];
      const photos = [
        ...new Set(
          [product.imglink, ...more]
            .filter((url): url is string => isShownImageUrl(url, hosts))
            .map((url) => url.trim()),
        ),
      ];
      return {
        id: product.id,
        name: product.name,
        description: product.description,
        imglink: photos[0] ?? '',
        moreImages: photos.slice(1),
        price: product.price,
        offerPrice: product.offerPrice,
        quantity: product.quantity,
        type: product.type,
        deliveryTime: product.deliveryTime,
        variants: cleanVariants(product.variants),
      };
    });
}
