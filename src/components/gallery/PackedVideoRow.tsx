'use client';

import { useMemo } from 'react';
import VideoRow from './VideoRow';
import { unpackVideos } from '@/lib/gallery-compact';

/** VideoRow for a list of videos that comes packed from a server page (videosData in gallery.ts) */
export default function PackedVideoRow({ data, currentProduct }: { data: string; currentProduct?: string }) {
  const { videos, names, productCovers } = useMemo(() => unpackVideos(data), [data]);
  return <VideoRow videos={videos} names={names} productCovers={productCovers} currentProduct={currentProduct} />;
}
