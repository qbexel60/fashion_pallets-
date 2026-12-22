import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import ProductPageDetails from '@/components/products/ProductPageDetails';
import {
  findBySlug,
  isPreOrder,
  isSoldOut,
  productPath,
  productSlug,
  unitPrice,
  type ShopProduct,
} from '@/components/products/shop';
import { productDetail } from '@/lib/gallery';
import { croppedSizes, photoSrcSet, plural, productHref, type GalleryPhoto } from '@/lib/gallery-shared';
import { getProducts, getProductsForPages } from '@/lib/products';
import { galleryIdOf } from '@/lib/shop-gallery';

// Each shop product's own page, to share and to link ads to. Static (ISR): rebuilt once a day and after every
// product change in the admin (refreshShopPages). A product added later gets its page on the first visit.
export const revalidate = 86400;

type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  return (await getProducts()).map((product) => ({ slug: productSlug(product) }));
}

const SITE = 'https://fashionpalletebd.com';
const taka = (product: ShopProduct) => Math.round(unitPrice(product.price, product.offerPrice));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const product = findBySlug(await getProductsForPages(), slug);
  if (!product) notFound();
  const kind = isPreOrder(product.type) ? 'Pre-order' : 'Ready stock';
  return {
    title: `${product.name} ৳${taka(product)} · Fashion Palette BD`,
    description: `${kind}. ${product.deliveryTime}. ${product.description.replace(/\s+/g, ' ')}`.slice(0, 200),
    alternates: { canonical: productPath(product) },
    // Link previews show the product's photo. This replaces the layout's whole openGraph, so it repeats the site's
    // name and type; without a photo it is left out, and the layout's own picture shows.
    ...(product.imglink && {
      openGraph: {
        siteName: 'Fashion Palette BD',
        type: 'website',
        images: [{ url: product.imglink, alt: product.name }],
      },
    }),
  };
}

export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  const product = findBySlug(await getProductsForPages(), slug);
  if (!product) notFound();
  // An address with an old name, or none, goes to the current one
  if (slug !== productSlug(product)) permanentRedirect(productPath(product));

  const preOrder = isPreOrder(product.type);
  const galleryId = galleryIdOf(product);
  const gallery = galleryId ? productDetail(galleryId) : null;

  return (
    <main className="mx-auto max-w-5xl px-4 pb-20 font-sans">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productData(product)).replace(/</g, '\\u003c') }}
      />
      <Link
        href={preOrder ? '/products/list?tab=pre-order' : '/products/list?tab=stock'}
        className="mb-3 mt-6 inline-flex min-h-11 items-center gap-2 rounded-full py-2 pr-3 text-sm text-white/70 transition hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {preOrder ? 'All pre-order products' : 'All stock products'}
      </Link>

      <ProductPageDetails product={product} />

      {gallery && gallery.real.length + gallery.reviews.length > 0 && (
        <section className="mt-12 border-t border-white/10 pt-8">
          <h2 className="text-xl font-bold sm:text-2xl">Real pictures and reviews</h2>
          <p className="mt-1 text-sm text-gray-300">
            {[
              ...(gallery.real.length ? [plural(gallery.real.length, 'real picture')] : []),
              ...(gallery.reviews.length ? [plural(gallery.reviews.length, 'customer review')] : []),
            ].join(' and ')}{' '}
            of this product
          </p>
          <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-6 sm:gap-3">
            {[...gallery.reviews.slice(0, 3), ...gallery.real.slice(0, 6)].slice(0, 6).map((photo) => (
              <GalleryThumb key={photo.url} photo={photo} href={productHref(gallery.product.id)} />
            ))}
          </div>
          <Link
            href={productHref(gallery.product.id)}
            className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-black transition hover:bg-white/85"
          >
            See them all
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </section>
      )}
    </main>
  );
}

const THUMB_SIZES = '(min-width: 1024px) 155px, (min-width: 640px) calc((100vw - 92px) / 6), calc((100vw - 48px) / 3)';

function GalleryThumb({ photo, href }: { photo: GalleryPhoto; href: string }) {
  return (
    // The button below goes to the same page, so the pictures stay out of the Tab order
    <Link href={href} prefetch={false} tabIndex={-1} aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element -- R2 thumbnails in the sizes the page needs */}
      <img
        src={photo.thumb}
        srcSet={photoSrcSet(photo)}
        sizes={croppedSizes(THUMB_SIZES, photo, 3 / 4)}
        alt=""
        width={300}
        height={400}
        loading="lazy"
        decoding="async"
        className="aspect-[3/4] w-full rounded-lg object-cover"
      />
    </Link>
  );
}

/** The product for search engines: its price and whether it can be ordered (schema.org Product). */
function productData(product: ShopProduct) {
  const availability = isSoldOut(product) ? 'OutOfStock' : isPreOrder(product.type) ? 'PreOrder' : 'InStock';
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.description,
    image: [product.imglink, ...product.moreImages].filter(Boolean).slice(0, 5),
    offers: {
      '@type': 'Offer',
      url: `${SITE}${productPath(product)}`,
      priceCurrency: 'BDT',
      price: taka(product),
      availability: `https://schema.org/${availability}`,
    },
  };
}
