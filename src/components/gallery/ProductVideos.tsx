import VideoRow from './VideoRow';
import type { GalleryVideo } from '@/lib/gallery-shared';

/** A product's videos in one row that scrolls sideways; each opens in the video player. */
export default function ProductVideos({
  productId,
  videos,
  names,
  productCovers,
}: {
  /** The product whose page this is */
  productId: string;
  /** Its videos, in page order */
  videos: GalleryVideo[];
  /** Product id -> name */
  names: Record<string, string>;
  /** Product id -> its cover's small image */
  productCovers: Record<string, string>;
}) {
  if (!videos.length) return null;

  return (
    <section>
      <h2 className="mb-5 flex items-baseline gap-3 font-sans text-lg font-semibold text-white">
        Videos
        <span className="text-sm font-normal text-white/40">{videos.length}</span>
      </h2>
      <VideoRow videos={videos} names={names} productCovers={productCovers} currentProduct={productId} />
    </section>
  );
}
