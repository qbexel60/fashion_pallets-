import { revalidatePath } from 'next/cache';
import prisma from './prisma';
import { imageHosts, isShownImageUrl } from './placeholder';
import type { ShopProduct } from '@/components/products/shop';

/**
 * The static shop pages (ISR) that show products: the Pre-Order tab, and the Stock tab that next.config.ts
 * serves for /products/list?tab=stock.
 */
export const SHOP_PAGES = ['/products/list', '/products/list/stock'];

/** The other static pages with shop products in them: a route with [..] stands for all of its pages. */
const PAGES_WITH_PRODUCTS = ['/', '/products/[slug]', '/gallery/product/[id]', '/sitemap.xml'];

/** Rebuilds every page that shows shop products on its next visit. The admin API calls it after each change. */
export function refreshShopPages() {
  for (const page of [...SHOP_PAGES, ...PAGES_WITH_PRODUCTS]) {
    try {
      if (page.includes('[')) revalidatePath(page, 'page');
      else revalidatePath(page);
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

let builtWith: Promise<ShopProduct[]> | undefined;

/**
 * getProducts() for the pages there are many of (every gallery product has one): while the site is being built they
 * share one database query per build worker. After that each page asks for itself, so an admin's change shows.
 */
export function getProductsForPages(): Promise<ShopProduct[]> {
  if (process.env.NEXT_PHASE !== 'phase-production-build') return getProducts();
  return (builtWith ??= getProducts());
}
