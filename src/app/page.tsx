import HomePage from '@/components/HomePage';
import { shortLive, shortPhoto, shortProduct } from '@/components/home-data';
import { isPreOrder } from '@/components/products/shop';
import { galleryCounts, galleryPhotos, galleryVideos, productCovers, productNames } from '@/lib/gallery';
import type { GalleryKind, GalleryPhoto } from '@/lib/gallery-shared';
import { getProducts } from '@/lib/products';

// Static, like the shop's pages: rebuilt once a day and after every product change in the admin (refreshShopPages),
// for the number of products in each tab of the shop.
export const revalidate = 86400;

/** How many of the newest photos each showcase section shows, and how many of the newest lives the page shows */
const PHOTOS = 3;
const LIVES = 10;

/** The newest photos, each of a product none of the others show; newest photos of any product fill up if too few */
function differentProducts(list: GalleryPhoto[]) {
  const seen = new Set<string>();
  const picked: GalleryPhoto[] = [];
  for (const photo of list) {
    if (picked.length === PHOTOS) return picked;
    const ids = photo.products ?? [];
    if (!ids.length || ids.some((id) => seen.has(id))) continue;
    ids.forEach((id) => seen.add(id));
    picked.push(photo);
  }
  return [...picked, ...list.filter((photo) => !picked.includes(photo))].slice(0, PHOTOS);
}

export default async function page() {
  const products = await getProducts();
  const preOrder = products.filter((product) => isPreOrder(product.type)).length;

  const photos = (kind: GalleryKind) => differentProducts(galleryPhotos(kind)).map((photo) => shortPhoto(kind, photo));

  const lives = galleryVideos().filter((video) => video.kind === 'live');
  const shown = lives.slice(0, LIVES);
  // Names and covers of only the products in them
  const ids = [...new Set(shown.flatMap((video) => video.products ?? []))];
  const names = productNames();
  const covers = productCovers();

  return (
    <HomePage
      shop={{ stock: products.length - preOrder, preOrder }}
      showcase={{
        preOrdered: photos('preOrdered'),
        real: photos('real'),
        reviews: photos('reviews'),
        products: galleryCounts().products,
      }}
      lives={{
        total: lives.length,
        lives: shown.map((video) => shortLive(video, ids)),
        products: ids.map((id) => shortProduct(id, names[id], covers[id])),
      }}
    />
  );
}
