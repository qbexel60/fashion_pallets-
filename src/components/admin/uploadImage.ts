// Uploads a photo picked in the admin panel and returns its URL.
//
// Photos are shrunk in the browser first. Vercel turns away request bodies over 4.5 MB before they reach the
// upload route, and the route takes JPG, PNG, WebP, AVIF and GIF files up to 4 MB.

import { LOGGED_OUT, NO_CONNECTION, errorMessage, readJson } from './adminApi';

/** Largest file the upload route takes. */
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

// Longest side, in pixels, and WebP/JPEG quality of a shrunk photo.
const MAX_SIDE = 2000;
const QUALITY = 0.85;
// Smaller sides to try when a shrunk photo is still too heavy (only very detailed PNGs get there).
const FALLBACK_SIDES = [1600, 1200];
// Photos this light, with no side longer than MAX_SIDE, are uploaded as they are.
const LIGHT_BYTES = 1024 * 1024;
// File types the upload route takes.
const UPLOAD_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif']);
// A stalled connection must not keep the form waiting (and its Save button disabled) for ever.
const UPLOAD_TIMEOUT_MS = 2 * 60 * 1000;

const TOO_LARGE = 'This photo is too large (over 4 MB). Please choose a smaller one.';
const TOO_SLOW = 'The upload is taking too long. Please check the connection and try again.';
const NOT_A_PHOTO = 'Please choose a photo (JPG, PNG, WebP or GIF).';
const UNREADABLE = "This photo can't be opened here. Please choose a JPG, PNG or WebP photo.";

/** An upload problem, with a message for the owner. `stopBatch`: the next photos would fail the same way. */
export class UploadError extends Error {
  stopBatch: boolean;

  constructor(message: string, stopBatch = false) {
    super(message);
    this.name = 'UploadError';
    this.stopBatch = stopBatch;
  }
}

/** Shrinks `file` when needed, uploads it and returns its URL. Throws an UploadError with a message for the owner. */
export async function uploadImage(file: File): Promise<string> {
  let photo: Photo;
  try {
    photo = await preparePhoto(file);
  } catch (error) {
    throw error instanceof UploadError ? error : new UploadError(UNREADABLE);
  }

  const body = new FormData();
  body.append('image', photo.blob, photo.name);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPLOAD_TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch('/api/admin/upload', { method: 'POST', body, signal: controller.signal });
  } catch {
    throw new UploadError(controller.signal.aborted ? TOO_SLOW : NO_CONNECTION, true);
  } finally {
    clearTimeout(timer);
  }

  const reply = await readJson(response);
  if (response.ok && reply?.success === true && typeof reply.url === 'string') return reply.url;
  if (response.status === 401) throw new UploadError(LOGGED_OUT, true);
  // Vercel's own "too large" answer is not JSON.
  if (response.status === 413) throw new UploadError(TOO_LARGE);
  throw new UploadError(errorMessage(reply, 'Upload failed. Please try again.'));
}

type Photo = { blob: Blob; name: string };

async function preparePhoto(file: File): Promise<Photo> {
  const type = file.type.toLowerCase();
  if ((type && !type.startsWith('image/')) || type === 'image/svg+xml') throw new UploadError(NOT_A_PHOTO);

  const canSendAsIs = UPLOAD_TYPES.has(type) && file.size <= MAX_UPLOAD_BYTES;
  const asIs: Photo = { blob: file, name: file.name || 'photo' };

  // GIFs may be animated, so they are never redrawn.
  if (type === 'image/gif') {
    if (!canSendAsIs) throw new UploadError('This GIF is over 4 MB. Please choose a smaller one.');
    return asIs;
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    let image: HTMLImageElement | null = null;
    try {
      image = await loadImage(objectUrl);
    } catch {
      // Handled below.
    }
    const width = image?.naturalWidth ?? 0;
    const height = image?.naturalHeight ?? 0;
    if (!image || !width || !height) {
      // This browser can't open it, but the server may still take it as it is (e.g. an AVIF on an older phone).
      if (canSendAsIs) return asIs;
      throw new UploadError(UNREADABLE);
    }

    const longest = Math.max(width, height);
    if (canSendAsIs && file.size <= LIGHT_BYTES && longest <= MAX_SIDE) return asIs;

    // Anything but a JPEG may have see-through parts, which must stay see-through.
    const mayHaveAlpha = type !== 'image/jpeg';
    const sides = [MAX_SIDE, ...FALLBACK_SIDES].filter((side, i) => i === 0 || side < longest);
    for (const side of sides) {
      const scale = Math.min(1, side / longest);
      const blob = await drawPhoto(
        image,
        Math.max(1, Math.round(width * scale)),
        Math.max(1, Math.round(height * scale)),
        mayHaveAlpha,
      );
      if (blob.size <= MAX_UPLOAD_BYTES) {
        // Keep the original when it is the lighter of the two.
        if (canSendAsIs && file.size <= blob.size) return asIs;
        return { blob, name: `photo.${extensionOf(blob.type)}` };
      }
    }

    if (canSendAsIs) return asIs;
    throw new UploadError(TOO_LARGE);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

// Browsers turn the photo the right way up (EXIF orientation) when they open it in an <img>.
function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Could not open the photo'));
    image.src = src;
  });
}

async function drawPhoto(image: HTMLImageElement, width: number, height: number, mayHaveAlpha: boolean) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  try {
    const context = canvas.getContext('2d');
    if (!context) throw new UploadError(UNREADABLE);
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, 0, 0, width, height);

    // WebP keeps see-through parts.
    if (canEncodeWebp()) return await canvasToBlob(canvas, 'image/webp', QUALITY);
    // No WebP encoder (Safari, all iPhone browsers): JPEG, or PNG when the photo has see-through pixels.
    if (mayHaveAlpha && hasTransparentPixels(context, width, height)) return await canvasToBlob(canvas, 'image/png');
    return await canvasToBlob(canvas, 'image/jpeg', QUALITY);
  } finally {
    // Free the canvas memory right away: iPhones limit how much canvas memory a page may use.
    canvas.width = 0;
    canvas.height = 0;
  }
}

let webpEncoding: boolean | undefined;

function canEncodeWebp() {
  if (webpEncoding === undefined) {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1;
      canvas.height = 1;
      // Browsers that can't write WebP return a PNG instead.
      webpEncoding = canvas.toDataURL('image/webp').startsWith('data:image/webp');
    } catch {
      webpEncoding = false;
    }
  }
  return webpEncoding;
}

function hasTransparentPixels(context: CanvasRenderingContext2D, width: number, height: number) {
  try {
    const { data } = context.getImageData(0, 0, width, height);
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] < 255) return true;
    }
    return false;
  } catch {
    return true;
  }
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new UploadError(UNREADABLE))), type, quality);
  });
}

function extensionOf(type: string) {
  if (type === 'image/jpeg') return 'jpg';
  if (type === 'image/png') return 'png';
  return 'webp';
}
