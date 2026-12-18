import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import ProductPhotos from '@/components/gallery/ProductPhotos';
import ProductVideos from '@/components/gallery/ProductVideos';
import {
  currentProductId,
  mayNotHaveArrived,
  productCovers,
  productDetail,
  productIds,
  productNames,
} from '@/lib/gallery';
import { plural, preOrderMonths, productHref, type GalleryProduct } from '@/lib/gallery-shared';

export function generateStaticParams() {
  return productIds().map((id) => ({ id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  // Old ids of merged products redirect to the merged product (see Page) and get its metadata, so an in-app link to
  // one shows that product's title straight away, not the site's plain title until the redirect lands. (Calling
  // permanentRedirect here instead leaves the tab with no title meanwhile.)
  const detail = productDetail(currentProductId(id));
  // Unknown ids show the 404 page. notFound() here too puts not-found.tsx's title in the page's data, not just its
  // HTML, so the tab keeps it once the page loads.
  if (!detail) notFound();
  const { product, real, reviews, videos } = detail;
  const counts = [
    plural(real.length, 'real picture'),
    ...(videos.length ? [plural(videos.length, 'video')] : []),
    plural(reviews.length, 'customer review'),
  ];
  const photo = detail.preOrdered[0];
  return {
    title: `${product.name} · Gallery · Fashion Palette BD`,
    description: `${product.name}, pre-ordered ${preOrderMonths(product).join(', ')}. ${counts.slice(0, -1).join(', ')} and ${counts.at(-1)}.`,
    // Link previews show the product's photo. This replaces the layout's whole openGraph, so it repeats the site's
    // name and type; without a photo it is left out, and the layout's own picture shows.
    ...(photo && {
      openGraph: {
        siteName: 'Fashion Palette BD',
        type: 'website',
        images: [{ url: photo.url, width: photo.width, height: photo.height, alt: product.name }],
      },
    }),
  };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // Products pre-ordered more than once were merged: old links go to the merged product
  const current = currentProductId(id);
  if (current !== id) permanentRedirect(productHref(current));
  const detail = productDetail(id);
  if (!detail) notFound();
  const { product, preOrdered, real, reviews, videos, newer, older } = detail;
  // Only the names this page can show: this product's, and those of the products in its photos and videos
  const allNames = productNames();
  const shownIds = new Set([
    product.id,
    ...[...preOrdered, ...real, ...reviews, ...videos].flatMap((m) => m.products ?? []),
  ]);
  const names = Object.fromEntries([...shownIds].filter((pid) => pid in allNames).map((pid) => [pid, allNames[pid]]));
  // Small photos of the products in its videos, for the video player
  const allCovers = productCovers();
  const covers = Object.fromEntries(
    [...new Set(videos.flatMap((v) => v.products ?? []))].map((pid) => [pid, allCovers[pid]]),
  );
  // No real pictures or reviews: say why only when it may really still be on its way. A product with real, review
  // or live videos has arrived, and those show just above.
  const arrived = videos.some((v) => v.kind !== 'preOrder');
  const noPhotosNote =
    real.length || reviews.length || arrived
      ? null
      : mayNotHaveArrived(product)
        ? 'Real pictures and reviews show up here once this product has arrived.'
        : 'No real pictures or reviews yet.';

  return (
    <main className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
      <Link
        href="/gallery/preOrdered"
        className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full py-2 pr-3 font-sans text-sm text-white/60 transition hover:text-white sm:min-h-0"
      >
        <ArrowLeft className="h-4 w-4" />
        All products
      </Link>

      <header className="pb-10 pt-4 sm:pb-12">
        <p className="font-sans text-xs uppercase tracking-[0.18em] text-white/45">
          Pre-order · {preOrderMonths(product).join(' · ')}
        </p>
        <h1 className="mt-3 max-w-3xl text-3xl leading-tight tracking-tight sm:text-5xl">{product.name}</h1>
        <div className="mt-5 flex flex-wrap gap-2 font-sans text-xs">
          {[
            plural(preOrdered.length, 'photo'),
            ...(videos.length ? [plural(videos.length, 'video')] : []),
            plural(real.length, 'real picture'),
            plural(reviews.length, 'review'),
          ].map((text) => {
            const [n, ...label] = text.split(' ');
            return (
              <span key={text} className="rounded-full bg-white/[0.06] px-3 py-1.5 text-white/70 ring-1 ring-white/10">
                <span className="font-semibold text-white">{n}</span> {label.join(' ')}
              </span>
            );
          })}
        </div>
      </header>

      <ProductPhotos
        name={product.name}
        names={names}
        afterPreOrdered={<ProductVideos productId={product.id} videos={videos} names={names} productCovers={covers} />}
        sections={[
          { kind: 'preOrdered', title: 'Pre-order photos', photos: preOrdered },
          { kind: 'real', title: 'Real pictures', photos: real },
          { kind: 'reviews', title: 'Customer reviews', photos: reviews },
        ]}
      />

      {noPhotosNote && <p className="mt-10 font-sans text-sm text-white/45">{noPhotosNote}</p>}

      <div className="mt-16 flex justify-center">
        <Link
          href="/products/list"
          className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 font-sans text-sm font-semibold text-black transition hover:bg-white/85"
        >
          See what&apos;s open for pre-order now
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      <nav className="mt-16 grid grid-cols-2 gap-3 border-t border-white/10 pt-8 font-sans sm:gap-6">
        <Neighbour product={newer} label="Newer" align="left" />
        <Neighbour product={older} label="Older" align="right" />
      </nav>
    </main>
  );
}

function Neighbour({ product, label, align }: { product?: GalleryProduct; label: string; align: 'left' | 'right' }) {
  if (!product) return <span />;
  return (
    <Link
      href={productHref(product.id)}
      className={`group block rounded-2xl p-3 transition hover:bg-white/[0.05] ${align === 'right' ? 'text-right' : ''}`}
    >
      <span className={`flex items-center gap-1.5 text-xs text-white/45 ${align === 'right' ? 'justify-end' : ''}`}>
        {align === 'left' && <ArrowLeft className="h-3.5 w-3.5" />}
        {label}
        {align === 'right' && <ArrowRight className="h-3.5 w-3.5" />}
      </span>
      <span className="mt-1 line-clamp-2 block text-sm font-medium text-white/85 group-hover:text-white">
        {product.name}
      </span>
    </Link>
  );
}
