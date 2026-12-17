import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import GalleryHeader from '@/components/gallery/GalleryHeader';
import PhotoWall from '@/components/gallery/PhotoWall';
import ProductGrid from '@/components/gallery/ProductGrid';
import {
  GALLERY_KINDS,
  categoryCovers,
  galleryCounts,
  galleryPhotos,
  productCategories,
  productNames,
  productSearchNames,
  productSold,
  productSummaries,
} from '@/lib/gallery';
import type { GalleryKind } from '@/lib/gallery-shared';

const TITLES: Record<GalleryKind, string> = {
  preOrdered: 'Pre-order products',
  real: 'Real pictures',
  reviews: 'Customer reviews',
};

export function generateStaticParams() {
  return GALLERY_KINDS.map((section) => ({ section }));
}

export async function generateMetadata({ params }: { params: Promise<{ section: string }> }): Promise<Metadata> {
  const { section } = await params;
  const title = TITLES[section as GalleryKind];
  return title ? { title: `${title} · Gallery · Fashion Palette BD` } : {};
}

export default async function Page({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (!GALLERY_KINDS.includes(section as GalleryKind)) notFound();
  const kind = section as GalleryKind;

  return (
    <main className="mx-auto max-w-7xl px-4 pb-24 sm:px-6">
      <GalleryHeader active={kind} counts={galleryCounts()} />
      {kind === 'preOrdered' ? (
        <ProductGrid products={productSummaries()} covers={categoryCovers()} />
      ) : (
        <PhotoWall
          kind={kind}
          photos={galleryPhotos(kind)}
          names={productNames()}
          searchNames={productSearchNames()}
          sold={productSold()}
          categories={productCategories()}
          covers={categoryCovers()}
        />
      )}
    </main>
  );
}
