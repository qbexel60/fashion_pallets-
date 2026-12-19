import PackedVideoRow from './PackedVideoRow';
import { videosData } from '@/lib/gallery';
import type { GalleryVideo } from '@/lib/gallery-shared';

/** A product's videos in one row that scrolls sideways; each opens in the video player. */
export default function ProductVideos({
  productId,
  videos,
}: {
  /** The product whose page this is */
  productId: string;
  /** Its videos, in page order */
  videos: GalleryVideo[];
}) {
  if (!videos.length) return null;

  return (
    <section>
      <h2 className="mb-5 flex items-baseline gap-3 font-sans text-lg font-semibold text-white">
        Videos
        <span className="text-sm font-normal text-white/40">{videos.length}</span>
      </h2>
      {/* The videos go to the browser packed, with the names and covers of their products (gallery-compact.ts) */}
      <PackedVideoRow data={videosData(videos)} currentProduct={productId} />
    </section>
  );
}
