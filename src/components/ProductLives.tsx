'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import Container from './Container';
import VideoRow from './gallery/VideoRow';
import { fullLive, fullProduct, type ShortLive, type ShortProduct } from './home-data';
import type { GalleryVideo } from '@/lib/gallery-shared';

const ALL_LIVES = '/gallery/videos?kind=live';

export type ProductLivesData = {
  /** How many lives the gallery has */
  total: number;
  /** The newest of them, newest first */
  lives: (ShortLive | GalleryVideo)[];
  /** The products in them */
  products: ShortProduct[];
};

/** The newest lives from the gallery's videos, in a row; each plays in the video player. */
export default function ProductLives({ total, lives, products }: ProductLivesData) {
  const { videos, names, covers } = useMemo(() => {
    const items = products.map(fullProduct);
    const ids = items.map((product) => product.id);
    return {
      videos: lives.map((live) => fullLive(live, ids)),
      names: Object.fromEntries(items.map((product) => [product.id, product.name])),
      covers: Object.fromEntries(items.map((product) => [product.id, product.cover])),
    };
  }, [lives, products]);
  if (!total) return null;

  return (
    <section className="mb-10 mt-10">
      <Container>
        <h2 className="text-3xl font-bold text-white">Product Lives</h2>
        <div className="mb-5 mt-2 flex items-center justify-between gap-4">
          <p className="font-sans text-sm text-white/55">{total} lives, newest first</p>
          <Link
            href={ALL_LIVES}
            className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-4 py-2 font-sans text-sm font-medium text-white ring-1 ring-white/20 transition hover:bg-white hover:text-black sm:min-h-0"
          >
            See all
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <VideoRow
          videos={videos}
          names={names}
          productCovers={covers}
          more={{ href: ALL_LIVES, label: `See all ${total} lives` }}
          className="-mx-4"
          innerClassName="px-4"
        />
      </Container>
    </section>
  );
}
