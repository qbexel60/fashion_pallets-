'use client';

import { useMemo, useState } from 'react';
import CategoryFilter, { useCategory } from './CategoryFilter';
import FadeImage from './FadeImage';
import Lightbox from './Lightbox';
import SearchField from './SearchField';
import SortSelect, { useSortOrder } from './SortSelect';
import {
  CATEGORY_LABEL,
  KIND_LABEL,
  sortPhotos,
  type GalleryCategory,
  type GalleryKind,
  type GalleryPhoto,
} from '@/lib/gallery-shared';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 30;

/** A masonry wall of real pictures or reviews, each labelled with its product. */
export default function PhotoWall({
  kind,
  photos,
  names,
  searchNames,
  sold,
  categories,
  covers,
}: {
  kind: GalleryKind;
  photos: GalleryPhoto[];
  /** Product id -> name, for captions */
  names: Record<string, string>;
  /** Product id -> every name it was pre-ordered under, lowercased, for search */
  searchNames: Record<string, string>;
  /** Product id -> how well it sold, for sorting */
  sold: Record<string, number>;
  /** Product id -> its type, for the type buttons */
  categories: Record<string, GalleryCategory>;
  /** Type -> photo shown in its button */
  covers: Record<GalleryCategory, string>;
}) {
  const [query, setQuery] = useState('');
  const [type, setType] = useCategory();
  const [sort, setSort] = useSortOrder();
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [open, setOpen] = useState<number | null>(null);

  const inType = useMemo(
    () => (type ? photos.filter((p) => p.products?.some((id) => categories[id] === type)) : photos),
    [photos, categories, type],
  );
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const found = q ? inType.filter((p) => p.products?.some((id) => searchNames[id]?.includes(q))) : inType;
    return sortPhotos(found, sort, sold);
  }, [inType, searchNames, query, sort, sold]);

  const items = useMemo(() => filtered.map((photo) => ({ photo, kind })), [filtered, kind]);

  const noun = kind === 'reviews' ? 'reviews' : 'photos';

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
            placeholder={`Search ${inType.length} ${noun}`}
          />
          <SortSelect
            value={sort}
            onChange={(v) => {
              setSort(v);
              setVisible(PAGE_SIZE);
            }}
            label={kind === 'reviews' ? 'Sort reviews' : 'Sort photos'}
          />
        </div>
        <p className={cn('font-sans text-xs text-white/45', !query.trim() && 'hidden sm:block')}>
          {type || query.trim() ? `${filtered.length} of ${photos.length}` : photos.length} {noun}
        </p>
      </div>

      {filtered.length === 0 ? (
        <p className="py-20 text-center font-sans text-white/50">
          {query.trim()
            ? `Nothing for “${query.trim()}” yet.`
            : `No ${type ? `${CATEGORY_LABEL[type]} ` : ''}${noun} yet.`}
        </p>
      ) : (
        <div className="columns-2 gap-3 sm:columns-3 sm:gap-4 lg:columns-4">
          {filtered.slice(0, visible).map((photo, i) => {
            const name = (photo.products ?? []).map((id) => names[id]).filter(Boolean).join(' + ');
            return (
              <button
                key={photo.url}
                type="button"
                onClick={() => setOpen(i)}
                className="group relative mb-3 block w-full overflow-hidden rounded-2xl bg-white/[0.04] ring-1 ring-white/10 [break-inside:avoid] sm:mb-4"
              >
                <FadeImage
                  src={photo.thumb}
                  width={photo.width}
                  height={photo.height}
                  alt={name || KIND_LABEL[kind]}
                  priority={i < 4}
                  className="h-auto w-full group-hover:scale-[1.03]"
                />
                {name && (
                  <span className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent px-3 pb-2.5 pt-10 text-left font-sans text-[12px] font-medium leading-tight text-white">
                    <span className="line-clamp-2">{name}</span>
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {visible < filtered.length && (
        <div className="mt-10 flex justify-center">
          <button
            type="button"
            onClick={() => setVisible((n) => n + PAGE_SIZE)}
            className="rounded-full px-6 py-2.5 font-sans text-sm font-medium text-white ring-1 ring-white/20 transition hover:bg-white hover:text-black"
          >
            Show more · {filtered.length - visible} left
          </button>
        </div>
      )}

      {open !== null && items[open] && (
        <Lightbox items={items} index={open} onIndex={setOpen} onClose={() => setOpen(null)} names={names} />
      )}
    </div>
  );
}
