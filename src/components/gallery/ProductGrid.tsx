'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Camera, MessageCircleHeart } from 'lucide-react';
import { cn } from '@/lib/utils';
import CategoryFilter, { useCategory } from './CategoryFilter';
import FadeImage from './FadeImage';
import SearchField from './SearchField';
import SortSelect, { useSortOrder } from './SortSelect';
import {
  formatMonth,
  matchesProduct,
  plural,
  productHref,
  sortProducts,
  type GalleryCategory,
  type ProductSummary,
} from '@/lib/gallery-shared';

const PAGE_SIZE = 48;

export default function ProductGrid({
  products,
  covers,
}: {
  products: ProductSummary[];
  /** Type -> photo shown in its button */
  covers: Record<GalleryCategory, string>;
}) {
  const [query, setQuery] = useState('');
  const [type, setType] = useCategory();
  const [sort, setSort] = useSortOrder();
  const [visible, setVisible] = useState(PAGE_SIZE);

  const inType = useMemo(() => (type ? products.filter((p) => p.category === type) : products), [products, type]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sortProducts(q ? inType.filter((p) => matchesProduct(p, q)) : inType, sort);
  }, [inType, query, sort]);

  return (
    <div>
      <CategoryFilter
        value={type}
        onChange={(v) => {
          setType(v);
          setVisible(PAGE_SIZE);
        }}
        covers={covers}
      />
      <div className="mb-5 flex flex-col gap-2 sm:mb-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <SearchField
            value={query}
            onChange={(v) => {
              setQuery(v);
              setVisible(PAGE_SIZE);
            }}
            placeholder={`Search ${inType.length} products`}
          />
          <SortSelect
            value={sort}
            onChange={(v) => {
              setSort(v);
              setVisible(PAGE_SIZE);
            }}
            label="Sort products"
          />
        </div>
        <p className={cn('font-sans text-xs text-white/45', !query.trim() && 'hidden sm:block')}>
          {type || query.trim()
            ? `${filtered.length} of ${products.length} products`
            : 'Tap a product to see its real pictures and reviews'}
        </p>
      </div>

      {filtered.length === 0 ? (
        <p className="py-20 text-center font-sans text-white/50">No products match “{query}”.</p>
      ) : (
        <div className="grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 sm:gap-x-5 sm:gap-y-9 lg:grid-cols-4 xl:grid-cols-5">
          {filtered.slice(0, visible).map((p, i) => (
            <Link key={p.id} href={productHref(p.id)} className="group block font-sans">
              <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-white/[0.04] ring-1 ring-white/10">
                <FadeImage
                  src={p.cover.thumb}
                  alt={p.name}
                  fill
                  sizes="(min-width: 1280px) 20vw, (min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
                  priority={i < 4}
                  className="object-cover group-hover:scale-[1.04]"
                />
                {(p.real > 0 || p.reviews > 0) && (
                  <div className="absolute bottom-2 left-2 flex gap-1.5">
                    {p.real > 0 && (
                      <Badge label={plural(p.real, 'real picture')}>
                        <Camera className="h-3 w-3" />
                        {p.real}
                      </Badge>
                    )}
                    {p.reviews > 0 && (
                      <Badge label={plural(p.reviews, 'review')}>
                        <MessageCircleHeart className="h-3 w-3" />
                        {p.reviews}
                      </Badge>
                    )}
                  </div>
                )}
              </div>
              <h3 className="mt-3 line-clamp-2 text-[15px] font-medium leading-snug text-white/90 transition group-hover:text-white">
                {p.name}
              </h3>
              <p className="mt-1 text-xs text-white/45">{formatMonth(p.month)}</p>
            </Link>
          ))}
        </div>
      )}

      {visible < filtered.length && (
        <div className="mt-12 flex justify-center">
          <button
            type="button"
            onClick={() => setVisible((n) => n + PAGE_SIZE)}
            className="rounded-full px-6 py-2.5 font-sans text-sm font-medium text-white ring-1 ring-white/20 transition hover:bg-white hover:text-black"
          >
            Show more · {filtered.length - visible} left
          </button>
        </div>
      )}
    </div>
  );
}

function Badge({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <span
      title={label}
      aria-label={label}
      className="inline-flex items-center gap-1 rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-medium text-white ring-1 ring-white/15 backdrop-blur-md"
    >
      {children}
    </span>
  );
}
