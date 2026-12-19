// Gallery lists in a compact form, for the pages that send a whole list to the browser for their type buttons,
// search, sorting and "Show more". Sent as plain props, every photo carried two full R2 addresses and its date as
// text, and every product id came four times over (names, search names, sales, types): that was most of each page,
// e.g. 365 of the 434 KB of /gallery/videos. Packed here, a photo or a video is a short array: the 16-character
// name its files share (their addresses are rebuilt from it and the store's address, sent once per list), its size,
// its day as a number and its products as places in the list's own short list of products, which has only what the
// page shows of them. The server packs a list into one JSON string, which React sends as plain text and the browser
// reads with one JSON.parse. The components unpack it into the usual shapes (GalleryPhoto, GalleryVideo,
// ProductSummary and the product id maps), so everything after that works as before.
// Safe in client components: no photo data here.
import {
  GALLERY_CATEGORIES,
  VIDEO_KINDS,
  searchName,
  type GalleryCategory,
  type GalleryKind,
  type GalleryPhoto,
  type GalleryVideo,
  type ProductSummary,
} from './gallery-shared';

// ---------------------------------------------------------------------------------------------------------------
// Pieces

/**
 * The address every gallery file starts with, up to and including "/gallery/"
 * (https://pub-….r2.dev/gallery/), taken from one of them; empty when none has one
 */
function baseOf(urls: string[]) {
  const url = urls.find((u) => u.includes('/gallery/'));
  return url ? url.slice(0, url.indexOf('/gallery/') + '/gallery/'.length) : '';
}

/** The 16 hex characters that name a photo's or a video's files in the store */
const HASH = /^[0-9a-f]{16}$/;

/** A photo's files: <hash>.webp and <hash>-thumb.webp in its kind's folder */
const photoFiles = (base: string, kind: GalleryKind, hash: string) => ({
  url: `${base}${kind}/${hash}.webp`,
  thumb: `${base}${kind}/${hash}-thumb.webp`,
});

/** A photo's files, as their hash, or as both addresses when they are named some other way */
type PackedPhotoFiles = string | [url: string, thumb: string];

function packPhotoFiles(base: string, kind: GalleryKind, photo: { url: string; thumb: string }): PackedPhotoFiles {
  const hash = /([0-9a-f]{16})\.webp$/.exec(photo.url)?.[1];
  if (hash) {
    const files = photoFiles(base, kind, hash);
    if (files.url === photo.url && files.thumb === photo.thumb) return hash;
  }
  return [photo.url, photo.thumb];
}

const unpackPhotoFiles = (files: PackedPhotoFiles, base: string, kind: GalleryKind) =>
  typeof files === 'string' ? photoFiles(base, kind, files) : { url: files[0], thumb: files[1] };

/** A video's files: <hash>.mp4, <hash>-poster.webp and <hash>-thumb.webp in the videos folder */
const videoFiles = (base: string, hash: string) => ({
  url: `${base}videos/${hash}.mp4`,
  poster: `${base}videos/${hash}-poster.webp`,
  thumb: `${base}videos/${hash}-thumb.webp`,
});

/** A video's files, as their hash, or as their addresses: the thumbnail once when it is also the poster */
type PackedVideoFiles = string | [url: string, thumb: string] | [url: string, poster: string, thumb: string];

function packVideoFiles(base: string, video: GalleryVideo): PackedVideoFiles {
  const hash = /([0-9a-f]{16})\.mp4$/.exec(video.url)?.[1];
  if (hash) {
    const files = videoFiles(base, hash);
    if (files.url === video.url && files.poster === video.poster && files.thumb === video.thumb) return hash;
  }
  return video.poster === video.thumb ? [video.url, video.thumb] : [video.url, video.poster, video.thumb];
}

function unpackVideoFiles(files: PackedVideoFiles, base: string) {
  if (typeof files === 'string') return videoFiles(base, files);
  const [url, poster, thumb = poster] = files;
  return { url, poster, thumb };
}

/** A product cover's 320px copy (productCovers), as its hash when it is the usual one, or as its address */
function packCover(base: string, cover: string) {
  const hash = /\/([0-9a-f]{16})-s\.webp$/.exec(cover)?.[1];
  return hash && cover === `${base}preOrdered/${hash}-s.webp` ? hash : cover;
}

const unpackCover = (cover: string, base: string) => (HASH.test(cover) ? `${base}preOrdered/${cover}-s.webp` : cover);

/** A date as days since 1 January 1970 ("2026-09-04" -> 20700), or as it is when it isn't a plain YYYY-MM-DD */
type PackedDay = number | string;

const DAY = 86_400_000;

function packDay(date: string): PackedDay {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const day = m ? Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / DAY : NaN;
  return Number.isInteger(day) && unpackDay(day) === date ? day : date;
}

const unpackDay = (day: PackedDay) => (typeof day === 'number' ? new Date(day * DAY).toISOString().slice(0, 10) : day);

/** A photo's or a video's products: its one product's place in the list's products, several places, or null */
type PackedRefs = number | number[] | null;

/** Gives each product id a place in a list's products, in the order they come up */
function productPlaces() {
  const ids: string[] = [];
  const places = new Map<string, number>();
  const place = (id: string) => {
    let at = places.get(id);
    if (at === undefined) {
      at = ids.length;
      places.set(id, at);
      ids.push(id);
    }
    return at;
  };
  const pack = (products?: string[]): PackedRefs => {
    if (!products?.length) return null;
    const refs = products.map(place);
    return refs.length === 1 ? refs[0] : refs;
  };
  return { ids, place, pack };
}

const unpackRefs = (refs: PackedRefs, ids: string[]) =>
  refs === null ? undefined : (typeof refs === 'number' ? [refs] : refs).map((at) => ids[at]);

/** A photo: [files, width, height, products, day]; the day is left out when the photo has no date */
type PackedPhoto = [files: PackedPhotoFiles, width: number, height: number, products: PackedRefs, day?: PackedDay];

function packPhoto(photo: GalleryPhoto, base: string, kind: GalleryKind, pack: (ids?: string[]) => PackedRefs) {
  const packed: PackedPhoto = [packPhotoFiles(base, kind, photo), photo.width, photo.height, pack(photo.products)];
  if (photo.date !== undefined) packed.push(packDay(photo.date));
  return packed;
}

function unpackPhoto(packed: PackedPhoto, base: string, kind: GalleryKind, ids: string[]): GalleryPhoto {
  const [files, width, height, refs, day] = packed;
  const photo: GalleryPhoto = { ...unpackPhotoFiles(files, base, kind), width, height };
  if (day !== undefined) photo.date = unpackDay(day);
  const products = unpackRefs(refs, ids);
  if (products) photo.products = products;
  return photo;
}

/** A video: [files, width, height, length in seconds, day, kind (place in VIDEO_KINDS), products, title?] */
type PackedVideo = [
  files: PackedVideoFiles,
  width: number,
  height: number,
  duration: number,
  day: PackedDay,
  kind: number,
  products: PackedRefs,
  title?: string,
];

/** What a page knows of a product: undefined for one the gallery doesn't show */
export type ProductInfo = {
  name: string;
  otherNames?: string[];
  category: GalleryCategory;
  /** Real pictures + reviews */
  sold: number;
  /** Its cover's 320px copy */
  cover: string;
};
export type ProductLookup = (id: string) => ProductInfo | undefined;

const categoryPlace = (category: GalleryCategory) => GALLERY_CATEGORIES.indexOf(category);

// ---------------------------------------------------------------------------------------------------------------
// Real pictures or reviews, for the photo wall (/gallery/real, /gallery/reviews)

type PackedPhotoWall = {
  base: string;
  /** [id, name, sold, type (place in GALLERY_CATEGORIES), other names?]; just [id] for one the gallery doesn't show */
  products: ([id: string] | [id: string, name: string, sold: number, type: number, otherNames?: string[]])[];
  photos: PackedPhoto[];
};

export function packPhotoWall(kind: GalleryKind, photos: GalleryPhoto[], product: ProductLookup) {
  const base = baseOf(photos.map((p) => p.url));
  const places = productPlaces();
  const packed: PackedPhotoWall = {
    base,
    products: [],
    photos: photos.map((p) => packPhoto(p, base, kind, places.pack)),
  };
  packed.products = places.ids.map((id) => {
    const info = product(id);
    if (!info) return [id];
    const { name, sold, category, otherNames } = info;
    return otherNames?.length
      ? [id, name, sold, categoryPlace(category), otherNames]
      : [id, name, sold, categoryPlace(category)];
  });
  return JSON.stringify(packed);
}

/** The photo wall's photos, and their products' names, search names, sales and types (by product id) */
export function unpackPhotoWall(data: string, kind: GalleryKind) {
  const packed = JSON.parse(data) as PackedPhotoWall;
  const names: Record<string, string> = {};
  const searchNames: Record<string, string> = {};
  const sold: Record<string, number> = {};
  const categories: Record<string, GalleryCategory> = {};
  for (const row of packed.products) {
    if (row.length === 1) continue;
    const [id, name, soldCount, type, otherNames] = row;
    names[id] = name;
    searchNames[id] = searchName({ name, otherNames });
    sold[id] = soldCount;
    categories[id] = GALLERY_CATEGORIES[type];
  }
  const ids = packed.products.map(([id]) => id);
  const photos = packed.photos.map((p) => unpackPhoto(p, packed.base, kind, ids));
  return { photos, names, searchNames, sold, categories };
}

// ---------------------------------------------------------------------------------------------------------------
// Videos, for the video wall (/gallery/videos) and a product page's row of videos

type PackedVideos = {
  base: string;
  /** [id, name, cover (hash or address), type?]; just [id] for one the gallery doesn't show */
  products: ([id: string] | [id: string, name: string, cover: string, type?: number])[];
  videos: PackedVideo[];
};

/** `withTypes` adds each product's type, for the type buttons of the video wall */
export function packVideos(videos: GalleryVideo[], product: ProductLookup, withTypes = false) {
  const base = baseOf(videos.map((v) => v.url));
  const places = productPlaces();
  const packed: PackedVideos = {
    base,
    products: [],
    videos: videos.map((video) => {
      const row: PackedVideo = [
        packVideoFiles(base, video),
        video.width,
        video.height,
        video.duration,
        packDay(video.date),
        VIDEO_KINDS.indexOf(video.kind),
        places.pack(video.products),
      ];
      if (video.title !== undefined) row.push(video.title);
      return row;
    }),
  };
  packed.products = places.ids.map((id) => {
    const info = product(id);
    if (!info) return [id];
    const row: [string, string, string] = [id, info.name, packCover(base, info.cover)];
    return withTypes ? [...row, categoryPlace(info.category)] : row;
  });
  return JSON.stringify(packed);
}

/** The videos, and their products' names, covers (the 320px copy) and types (by product id) */
export function unpackVideos(data: string) {
  const packed = JSON.parse(data) as PackedVideos;
  const { base } = packed;
  const names: Record<string, string> = {};
  const productCovers: Record<string, string> = {};
  const categories: Record<string, GalleryCategory> = {};
  for (const row of packed.products) {
    if (row.length === 1) continue;
    const [id, name, cover, type] = row;
    names[id] = name;
    if (cover) productCovers[id] = unpackCover(cover, base);
    if (type !== undefined) categories[id] = GALLERY_CATEGORIES[type];
  }
  const ids = packed.products.map(([id]) => id);
  const videos = packed.videos.map(([files, width, height, duration, day, kind, refs, title]) => {
    const video: GalleryVideo = {
      ...unpackVideoFiles(files, base),
      width,
      height,
      duration,
      date: unpackDay(day),
      kind: VIDEO_KINDS[kind],
    };
    const products = unpackRefs(refs, ids);
    if (products) video.products = products;
    if (title !== undefined) video.title = title;
    return video;
  });
  return { videos, names, productCovers, categories };
}

// ---------------------------------------------------------------------------------------------------------------
// Products, for the grid of pre-order products (/gallery/preOrdered)

type PackedProductGrid = {
  base: string;
  /** [id, name, month, cover files, cover width, cover height, real pictures, reviews, type, other names?] */
  products: [
    id: string,
    name: string,
    month: string,
    cover: PackedPhotoFiles,
    width: number,
    height: number,
    real: number,
    reviews: number,
    type: number,
    otherNames?: string[],
  ][];
};

/** What the grid shows of each product: its months before the latest one and old ids are left out */
export function packProductGrid(products: ProductSummary[]) {
  const base = baseOf(products.map((p) => p.cover.url));
  const packed: PackedProductGrid = {
    base,
    products: products.map((p) => {
      const row: PackedProductGrid['products'][number] = [
        p.id,
        p.name,
        p.month,
        packPhotoFiles(base, 'preOrdered', p.cover),
        p.cover.width,
        p.cover.height,
        p.real,
        p.reviews,
        categoryPlace(p.category),
      ];
      if (p.otherNames?.length) row.push(p.otherNames);
      return row;
    }),
  };
  return JSON.stringify(packed);
}

export function unpackProductGrid(data: string): ProductSummary[] {
  const { base, products } = JSON.parse(data) as PackedProductGrid;
  return products.map(([id, name, month, cover, width, height, real, reviews, type, otherNames]) => ({
    id,
    name,
    month,
    ...(otherNames && { otherNames }),
    cover: { ...unpackPhotoFiles(cover, base, 'preOrdered'), width, height },
    real,
    reviews,
    category: GALLERY_CATEGORIES[type],
  }));
}

// ---------------------------------------------------------------------------------------------------------------
// A product page's photos: its pre-order photos, real pictures and reviews

const PAGE_KINDS = ['preOrdered', 'real', 'reviews'] as const satisfies readonly GalleryKind[];

type PackedProductPhotos = {
  base: string;
  /** [id, name]; just [id] for one the gallery doesn't show */
  products: ([id: string] | [id: string, name: string])[];
  /** Pre-order photos, real pictures and reviews */
  photos: [PackedPhoto[], PackedPhoto[], PackedPhoto[]];
};

export function packProductPhotos(photos: Record<GalleryKind, GalleryPhoto[]>, product: ProductLookup) {
  const base = baseOf(PAGE_KINDS.flatMap((kind) => photos[kind].map((p) => p.url)));
  const places = productPlaces();
  const packed: PackedProductPhotos = {
    base,
    products: [],
    photos: [
      photos.preOrdered.map((p) => packPhoto(p, base, 'preOrdered', places.pack)),
      photos.real.map((p) => packPhoto(p, base, 'real', places.pack)),
      photos.reviews.map((p) => packPhoto(p, base, 'reviews', places.pack)),
    ],
  };
  packed.products = places.ids.map((id) => {
    const info = product(id);
    return info ? [id, info.name] : [id];
  });
  return JSON.stringify(packed);
}

/** The page's photos of each kind (pre-order photos, real pictures, reviews), and their products' names */
export function unpackProductPhotos(data: string) {
  const { base, products, photos } = JSON.parse(data) as PackedProductPhotos;
  const names: Record<string, string> = {};
  for (const row of products) if (row.length === 2) names[row[0]] = row[1];
  const ids = products.map(([id]) => id);
  const sections = PAGE_KINDS.map((kind, i) => ({
    kind,
    photos: photos[i].map((p) => unpackPhoto(p, base, kind, ids)),
  }));
  return { names, sections };
}

// ---------------------------------------------------------------------------------------------------------------
// Every field is packed

/** True when `Fields` names every field of T */
type Names<T, Fields extends keyof T> = [Exclude<keyof T, Fields>] extends [never] ? true : false;
type Assert<T extends true> = T;

/**
 * The fields of a photo and a video that the packers above carry, and those of a product that the grid carries or
 * leaves out. A field added to one of these types later has to be packed and unpacked here too, or the pages would
 * lose it on its way to the browser without a word: until it is named below, this does not compile.
 */
export type PackedFields = [
  Assert<Names<GalleryPhoto, 'url' | 'thumb' | 'width' | 'height' | 'date' | 'products'>>,
  Assert<
    Names<
      GalleryVideo,
      'url' | 'poster' | 'thumb' | 'width' | 'height' | 'duration' | 'date' | 'kind' | 'products' | 'title'
    >
  >,
  // The grid leaves out a product's earlier pre-order months and its old ids
  Assert<
    Names<
      ProductSummary,
      'id' | 'name' | 'month' | 'otherNames' | 'cover' | 'real' | 'reviews' | 'category' | 'months' | 'aliases'
    >
  >,
];
