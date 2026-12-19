import HomePage from '@/components/HomePage';
import { shortLive, shortPhoto, shortProduct } from '@/components/home-data';
import { galleryCounts, galleryPhotos, galleryVideos, productCovers, productNames } from '@/lib/gallery';
import type { GalleryKind } from '@/lib/gallery-shared';

/** How many of the newest photos each showcase section shows, and how many of the newest lives the page shows */
const PHOTOS = 3;
const LIVES = 10;

export default function page() {
  const photos = (kind: GalleryKind) =>
    galleryPhotos(kind)
      .slice(0, PHOTOS)
      .map((photo) => shortPhoto(kind, photo));

  const lives = galleryVideos().filter((video) => video.kind === 'live');
  const shown = lives.slice(0, LIVES);
  // Names and covers of only the products in them
  const ids = [...new Set(shown.flatMap((video) => video.products ?? []))];
  const names = productNames();
  const covers = productCovers();

  return (
    <HomePage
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
