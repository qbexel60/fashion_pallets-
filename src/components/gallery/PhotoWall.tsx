'use client';

import { useMemo, useState } from 'react';
import CategoryFilter, { useCategory } from './CategoryFilter';
import FadeImage from './FadeImage';
import Lightbox from './Lightbox';
import Masonry from './Masonry';
import SearchField from './SearchField';
import SortSelect, { useSortOrder } from './SortSelect';
import { useListMemory } from './useListMemory';
import { useAddress } from './useUrlParam';
import {
  CATEGORY_LABEL,
  KIND_LABEL,
  photoSrcSet,
  sortPhotos,
  type GalleryCategory,
  type GalleryKind,
  type GalleryPhoto,
} from '@/lib/gallery-shared';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 30;

const photoRatio = (photo: GalleryPhoto) => photo.height / photo.width;

/** How wide a photo shows: a column of the wall (2, 3 or 4) in the page's 1280px, less its padding and the gaps */
const PHOTO_SIZES =
  '(min-width: 1280px) 296px, (min-width: 1024px) calc((100vw - 96px) / 4), (min-width: 640px) calc((100vw - 80px) / 3), calc(50vw - 22px)';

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
  const address = useAddress();
  const [query, setQuery] = useState('');
  const [type, setType] = useCategory(address);
  const [sort, setSort] = useSortOrder(address);
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [open, setOpen] = useState<number | null>(null);

  // Back from a product page finds the search, "Show more" and the scroll position as they were
  useListMemory(
    kind,
    { query, visible },
    (saved) => {
      if (typeof saved.query === 'string') setQuery(saved.query);
      if (typeof saved.visible === 'number' && saved.visible > PAGE_SIZE) setVisible(saved.visible);
    },
    address.read,
  );

  const inType = useMemo(
    () => (type ? photos.filter((p) => p.products?.some((id) => categories[id] === type)) : photos),
    [photos, categories, type],
  );
  const q = query.trim();
  const filtered = useMemo(() => {
    const lower = q.toLowerCase();
    const found = lower ? inType.filter((p) => p.products?.some((id) => searchNames[id]?.includes(lower))) : inType;
    return sortPhotos(found, sort, sold);
  }, [inType, searchNames, q, sort, sold]);

  const items = useMemo(() => filtered.map((photo) => ({ photo, kind })), [filtered, kind]);
  const shown = useMemo(() => filtered.slice(0, visible), [filtered, visible]);

  const noun = kind === 'reviews' ? 'reviews' : 'photos';
  const chooseType = (v: GalleryCategory | null) => {
    setType(v);
    setVisible(PAGE_SIZE);
  };

  return (
    <div>
      {address.sync}
      <CategoryFilter value={type} onChange={chooseType} covers={covers} />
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
        <p className={cn('font-sans text-xs text-white/45', !q && 'hidden sm:block')}>
          {type || q ? `${filtered.length} of ${photos.length}` : photos.length} {noun}
        </p>
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center gap-5 py-20 text-center font-sans text-white/50">
          <p>
            {q
              ? `Nothing${type ? ` in ${CATEGORY_LABEL[type]}` : ''} for “${q}” yet.`
              : `No ${type ? `${CATEGORY_LABEL[type]} ` : ''}${noun} yet.`}
          </p>
          {type && q && (
            <button
              type="button"
              onClick={() => chooseType(null)}
              className="rounded-full px-6 py-2.5 text-sm font-medium text-white ring-1 ring-white/20 transition hover:bg-white hover:text-black"
            >
              Search all types
            </button>
          )}
        </div>
      ) : (
        <Masonry items={shown} ratio={photoRatio}>
          {(photo, i, style) => {
            const name = (photo.products ?? [])
              .map((id) => names[id])
              .filter(Boolean)
              .join(' + ');
            return (
              <button
                key={photo.url}
                type="button"
                onClick={() => setOpen(i)}
                style={style}
                className="group relative block w-full overflow-hidden rounded-2xl bg-white/[0.04] ring-1 ring-white/10"
              >
                <FadeImage
                  src={photo.thumb}
                  srcSet={photoSrcSet(photo)}
                  sizes={PHOTO_SIZES}
                  alt={name || KIND_LABEL[kind]}
                  fill
                  // The first row loads first, once the list on screen is the one the address asks for
                  priority={address.settled && i < 4}
                  fetchPriority={address.settled && i < 2 ? 'high' : undefined}
                  className="object-cover group-hover:scale-[1.03]"
                />
                {name && (
                  <span className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent px-3 pb-2.5 pt-10 text-left font-sans text-[12px] font-medium leading-tight text-white">
                    <span className="line-clamp-2">{name}</span>
                  </span>
                )}
              </button>
            );
          }}
        </Masonry>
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
