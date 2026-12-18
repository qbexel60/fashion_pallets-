import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import Container from './Container';
import VideoRow from './gallery/VideoRow';
import { galleryVideos, productCovers, productNames } from '@/lib/gallery';

/** How many of the newest lives the home page shows */
const SHOWN = 10;
const ALL_LIVES = '/gallery/videos?kind=live';

/** The newest lives from the gallery's videos, in a row; each plays in the video player. */
export default function ProductLives() {
  const lives = galleryVideos().filter((video) => video.kind === 'live');
  if (!lives.length) return null;
  const shown = lives.slice(0, SHOWN);

  // Names and photos of only the products in them
  const ids = [...new Set(shown.flatMap((video) => video.products ?? []))];
  const allNames = productNames();
  const allCovers = productCovers();
  const names = Object.fromEntries(ids.map((id) => [id, allNames[id]]));
  const covers = Object.fromEntries(ids.map((id) => [id, allCovers[id]]));

  return (
    <section className="mb-10 mt-10">
      <Container>
        <h2 className="text-3xl font-bold text-white">Product Lives</h2>
        <div className="mb-5 mt-2 flex items-center justify-between gap-4">
          <p className="font-sans text-sm text-white/55">{lives.length} lives, newest first</p>
          <Link
            href={ALL_LIVES}
            className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-4 py-2 font-sans text-sm font-medium text-white ring-1 ring-white/20 transition hover:bg-white hover:text-black sm:min-h-0"
          >
            See all
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <VideoRow
          videos={shown}
          names={names}
          productCovers={covers}
          more={{ href: ALL_LIVES, label: `See all ${lives.length} lives` }}
          className="-mx-4"
          innerClassName="px-4"
        />
      </Container>
    </section>
  );
}
