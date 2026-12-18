import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import GalleryHeader from '@/components/gallery/GalleryHeader';
import PhotoWall from '@/components/gallery/PhotoWall';
import ProductGrid from '@/components/gallery/ProductGrid';
import VideoWall from '@/components/gallery/VideoWall';
import {
  GALLERY_KINDS,
  categoryCovers,
  galleryCounts,
  photoWallData,
  productGridData,
  videoWallData,
} from '@/lib/gallery';
import type { GallerySection } from '@/lib/gallery-shared';

const TITLES: Record<GallerySection, string> = {
  preOrdered: 'Pre-order products',
  real: 'Real pictures',
  reviews: 'Customer reviews',
  videos: 'Videos',
};
const SECTIONS: readonly GallerySection[] = [...GALLERY_KINDS, 'videos'];

export function generateStaticParams() {
  return SECTIONS.map((section) => ({ section }));
}

export async function generateMetadata({ params }: { params: Promise<{ section: string }> }): Promise<Metadata> {
  const { section } = await params;
  // Unknown sections show the 404 page: notFound() here too keeps not-found.tsx's title once the page loads
  if (!SECTIONS.includes(section as GallerySection)) notFound();
  return { title: `${TITLES[section as GallerySection]} · Gallery · Fashion Palette BD` };
}

export default async function Page({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (!SECTIONS.includes(section as GallerySection)) notFound();
  const kind = section as GallerySection;

  // Each list goes to the browser whole (for the type buttons, search, sorting and "Show more"), packed: see
  // gallery-compact.ts
  return (
    <main className="mx-auto max-w-7xl px-4 pb-24 sm:px-6">
      <GalleryHeader active={kind} counts={galleryCounts()} />
      {kind === 'videos' ? (
        <VideoWall data={videoWallData()} covers={categoryCovers()} />
      ) : kind === 'preOrdered' ? (
        <ProductGrid data={productGridData()} covers={categoryCovers()} />
      ) : (
        <PhotoWall kind={kind} data={photoWallData(kind)} covers={categoryCovers()} />
      )}
    </main>
  );
}
