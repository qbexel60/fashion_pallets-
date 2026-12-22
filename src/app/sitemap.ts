import type { MetadataRoute } from 'next';
import { productPath } from '@/components/products/shop';
import { productIds } from '@/lib/gallery';
import { productHref } from '@/lib/gallery-shared';
import { getProducts } from '@/lib/products';

// The addresses search engines should know. Rebuilt like the shop's pages (see refreshShopPages).
export const revalidate = 86400;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const products = await getProducts();
  return [
    '',
    '/products/list',
    '/products/list?tab=stock',
    '/gallery/preOrdered',
    '/gallery/real',
    '/gallery/reviews',
    '/gallery/videos',
    ...products.map(productPath),
    ...productIds().map(productHref),
  ].map((path) => ({ url: `https://fashionpalletebd.com${path}` }));
}
