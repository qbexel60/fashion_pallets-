import prisma from './prisma';
import { withoutRemovedImages } from './placeholder';

/** All products for the shop pages, in the admin's sort order. */
export async function getProducts() {
  const products = await prisma.product.findMany({
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
  });

  return products.map((product) => {
    const clean = withoutRemovedImages(product);
    const more = Array.isArray(clean.moreImages) ? clean.moreImages : [];
    const variants =
      clean.variants && typeof clean.variants === 'object' && !Array.isArray(clean.variants)
        ? (clean.variants as Record<string, string[]>)
        : undefined;
    return {
      ...clean,
      variants,
      moreImages: more.filter((url): url is string => typeof url === 'string' && url.trim() !== ''),
    };
  });
}
