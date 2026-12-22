// Uploads the gallery videos to Cloudflare R2 and writes src/constants/gallery-videos.json.
//
//   npm run upload-videos -- "<photos folder>"
//
// Videos sit in the photos folder under "4 Videos", one subfolder per type, picked by its leading number:
//   1 ... -> pre-order videos    2 ... -> real videos    3 ... -> customer reviews    4 ... -> lives
// File names start with the day the video was posted, e.g. "2026-09-11_5e6f7a8b9c.mp4". Newest come first.
//
// scripts/gallery-links.json "videos" names the product folder(s) each video shows and a short title, e.g.
//   {"4 Videos/2 Real/2026-09-11_5e6f7a8b9c.mp4": {"products": ["2026-08 Premium mary Jane shoes"], "title": "Mary Jane shoes arrived"}}
// and its "hidden" list names videos to leave out, by the same path.
//
// Each video is made ready for the web with ffmpeg, which must be installed: it is set up to start playing before
// it has fully loaded, and shrunk when it is heavier than about 2 Mbps. Its cover is taken from an early frame
// (WebP, 720 and 360 px wide). Files are named by their content, so running it again only uploads new videos.
import { config } from 'dotenv';
config({ path: '.env.local' });

import { execFile } from 'child_process';
import { createHash } from 'crypto';
import { createReadStream, promises as fs } from 'fs';
import os from 'os';
import path from 'path';
import { promisify } from 'util';
import sharp from 'sharp';
import { HeadObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';

const run = promisify(execFile);

type VideoKind = 'preOrder' | 'real' | 'review' | 'live';
type GalleryVideo = {
  url: string;
  poster: string;
  thumb: string;
  width: number;
  height: number;
  duration: number;
  date: string;
  kind: VideoKind;
  products?: string[];
  title?: string;
};
type Links = {
  sameProduct?: Record<string, string>;
  videos?: Record<string, { products?: string[]; title?: string }>;
  hidden?: string[];
};

const KIND_BY_PREFIX: Record<string, VideoKind> = { '1': 'preOrder', '2': 'real', '3': 'review', '4': 'live' };
const OUT_FILE = path.join('src', 'constants', 'gallery-videos.json');
const PHOTOS_FILE = path.join('src', 'constants', 'gallery-images.json');
const LINKS_FILE = path.join('scripts', 'gallery-links.json');
/** Videos heavier than this are shrunk */
const MAX_BITRATE = 2_200_000;

// Same as in upload-gallery.ts: "2026-07 Quilted chain shoulder bag" -> "2026-07-quilted-chain-shoulder-bag"
const productId = (folder: string) =>
  folder
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

for (const k of ['R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_BUCKET_NAME', 'R2_PUBLIC_URL']) {
  if (!process.env[k]) throw new Error(`${k} is missing in .env.local`);
}
const bucket = process.env.R2_BUCKET_NAME!;
const publicBase = process.env.R2_PUBLIC_URL!.replace(/\/+$/, '');
const s3 = new S3Client({
  region: 'auto',
  endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID!,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
  },
});

async function exists(key: string) {
  try {
    await s3.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
    return true;
  } catch {
    return false;
  }
}

async function put(key: string, body: Buffer, contentType: string) {
  for (let attempt = 1; ; attempt++) {
    try {
      await s3.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: key,
          Body: body,
          ContentType: contentType,
          CacheControl: 'public, max-age=31536000, immutable',
        }),
      );
      return;
    } catch (e) {
      if (attempt >= 4) throw e;
      await new Promise((r) => setTimeout(r, 3000 * attempt));
    }
  }
}

async function hashFile(file: string) {
  const hash = createHash('sha1');
  for await (const chunk of createReadStream(file)) hash.update(chunk as Buffer);
  return hash.digest('hex').slice(0, 16);
}

type Probe = {
  duration: number;
  width: number;
  height: number;
  bitrate: number;
  codec?: string;
  pixFmt?: string;
  audioCodec?: string;
};

async function probe(file: string): Promise<Probe> {
  const { stdout } = await run(
    'ffprobe',
    ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', file],
    {
      maxBuffer: 16 * 1024 * 1024,
    },
  );
  type Stream = {
    codec_type?: string;
    codec_name?: string;
    width?: number;
    height?: number;
    pix_fmt?: string;
    side_data_list?: { rotation?: number }[];
  };
  const info: { streams?: Stream[]; format?: { duration?: string; bit_rate?: string } } = JSON.parse(stdout);
  const streams = info.streams ?? [];
  const video = streams.find((s) => s.codec_type === 'video') ?? {};
  let { width = 0, height = 0 } = video;
  const rotation = video.side_data_list?.find((d) => d.rotation !== undefined)?.rotation ?? 0;
  if (Math.abs(rotation) === 90 || Math.abs(rotation) === 270) [width, height] = [height, width];
  return {
    duration: Math.round(Number(info.format?.duration ?? 0) * 10) / 10,
    width,
    height,
    bitrate: Number(info.format?.bit_rate ?? 0),
    codec: video.codec_name,
    pixFmt: video.pix_fmt,
    audioCodec: streams.find((s) => s.codec_type === 'audio')?.codec_name,
  };
}

/** The video, ready to stream: shrunk when heavy, otherwise only rearranged so it starts playing at once */
async function webVideo(file: string, info: Probe, out: string) {
  const reencode =
    info.bitrate > MAX_BITRATE || info.codec !== 'h264' || !['yuv420p', 'yuvj420p'].includes(info.pixFmt ?? '');
  const video = reencode
    ? [
        '-c:v',
        'libx264',
        '-preset',
        'veryfast',
        '-crf',
        '25',
        '-maxrate',
        '2000k',
        '-bufsize',
        '4000k',
        '-pix_fmt',
        'yuv420p',
      ]
    : ['-c:v', 'copy'];
  await run(
    'ffmpeg',
    [
      '-v',
      'error',
      '-y',
      '-i',
      file,
      '-map',
      '0:v:0',
      '-map',
      '0:a:0?',
      ...video,
      ...(info.audioCodec === 'aac' ? ['-c:a', 'copy'] : ['-c:a', 'aac', '-b:a', '128k']),
      '-map_metadata',
      '-1',
      '-movflags',
      '+faststart',
      out,
    ],
    { maxBuffer: 16 * 1024 * 1024 },
  );
  return reencode;
}

/** An early frame that is not black or blurred, as a PNG */
async function coverFrame(file: string, duration: number) {
  const at = duration > 60 ? duration * 0.08 : Math.min(1, duration * 0.1);
  const { stdout } = await run(
    'ffmpeg',
    [
      '-v',
      'error',
      '-ss',
      at.toFixed(2),
      '-i',
      file,
      '-vf',
      'thumbnail=48',
      '-frames:v',
      '1',
      '-f',
      'image2pipe',
      '-c:v',
      'png',
      '-',
    ],
    { encoding: 'buffer', maxBuffer: 64 * 1024 * 1024 },
  );
  return stdout as Buffer;
}

async function main() {
  const root = path.resolve(process.argv[2] ?? path.join('..', 'Fashion Palette BD photos'));
  const videosDir = (await fs.readdir(root, { withFileTypes: true })).find(
    (e) => e.isDirectory() && e.name.trim().startsWith('4'),
  );
  if (!videosDir) throw new Error(`No "4 Videos" folder in ${root}`);
  const links: Links = JSON.parse(await fs.readFile(LINKS_FILE, 'utf8').catch(() => '{}'));
  const sameProduct = links.sameProduct ?? {};
  const hidden = new Set(links.hidden ?? []);
  const shownUnder = (folder: string) => {
    for (let hops = 0; hops < 10 && sameProduct[folder]; hops++) folder = sameProduct[folder];
    return folder;
  };
  const photos = JSON.parse(await fs.readFile(PHOTOS_FILE, 'utf8')) as { products: { id: string }[] };
  const productIds = new Set(photos.products.map((p) => p.id));

  const known = new Map<string, GalleryVideo>();
  try {
    for (const v of JSON.parse(await fs.readFile(OUT_FILE, 'utf8')).videos as GalleryVideo[]) known.set(v.url, v);
  } catch {
    // First run
  }

  const files: { file: string; rel: string; kind: VideoKind }[] = [];
  const typesDir = path.join(root, videosDir.name);
  for (const entry of await fs.readdir(typesDir, { withFileTypes: true })) {
    const kind = entry.isDirectory() ? KIND_BY_PREFIX[entry.name.trim()[0]] : undefined;
    if (!kind) continue;
    for (const name of await fs.readdir(path.join(typesDir, entry.name))) {
      if (path.extname(name).toLowerCase() !== '.mp4') continue;
      const file = path.join(typesDir, entry.name, name);
      const rel = path.relative(root, file).split(path.sep).join('/');
      if (!hidden.has(rel)) files.push({ file, rel, kind });
    }
  }
  console.log(`${files.length} videos in ${videosDir.name}`);

  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'gallery-videos-'));
  const result: GalleryVideo[] = [];
  const unknownLinks = new Set<string>();
  const failed: string[] = [];
  let next = 0;
  let done = 0;
  let shrunk = 0;
  let uploadedBytes = 0;

  await Promise.all(
    Array.from({ length: 2 }, async () => {
      while (next < files.length) {
        const { file, rel, kind } = files[next++];
        try {
          const hash = await hashFile(file);
          const base = `gallery/videos/${hash}`;
          const url = `${publicBase}/${base}.mp4`;
          let media = known.get(url);
          if (!media) {
            const out = path.join(tmp, `${hash}.mp4`);
            if (await webVideo(file, await probe(file), out)) shrunk++;
            const info = await probe(out);
            const frame = await coverFrame(out, info.duration);
            const poster = await sharp(frame)
              .resize({ width: 720, withoutEnlargement: true })
              .webp({ quality: 74 })
              .toBuffer();
            const thumb = await sharp(frame)
              .resize({ width: 360, withoutEnlargement: true })
              .webp({ quality: 70 })
              .toBuffer();
            if (!(await exists(`${base}.mp4`))) {
              const body = await fs.readFile(out);
              await put(`${base}.mp4`, body, 'video/mp4');
              uploadedBytes += body.length;
            }
            if (!(await exists(`${base}-poster.webp`))) await put(`${base}-poster.webp`, poster, 'image/webp');
            if (!(await exists(`${base}-thumb.webp`))) await put(`${base}-thumb.webp`, thumb, 'image/webp');
            await fs.rm(out, { force: true });
            media = {
              url,
              poster: `${publicBase}/${base}-poster.webp`,
              thumb: `${publicBase}/${base}-thumb.webp`,
              width: info.width,
              height: info.height,
              duration: info.duration,
              date: '',
              kind,
            };
          }
          const link = links.videos?.[rel];
          const products = [
            ...new Set(
              (link?.products ?? [])
                .map((folder) => productId(shownUnder(folder)))
                .filter((id) => {
                  if (!productIds.has(id)) unknownLinks.add(id);
                  return productIds.has(id);
                }),
            ),
          ];
          const video: GalleryVideo = {
            url: media.url,
            poster: media.poster,
            thumb: media.thumb,
            width: media.width,
            height: media.height,
            duration: media.duration,
            date: path.basename(file).match(/^\d{4}-\d{2}-\d{2}/)?.[0] ?? '',
            kind,
          };
          if (products.length) video.products = products;
          if (link?.title) video.title = link.title;
          result.push(video);
        } catch (e) {
          failed.push(`${rel}: ${(e as Error).message.split('\n')[0]}`);
        }
        if (++done % 20 === 0 || done === files.length) {
          console.log(`  ${done}/${files.length}  (${(uploadedBytes / 1e9).toFixed(2)} GB uploaded)`);
        }
      }
    }),
  );
  await fs.rm(tmp, { recursive: true, force: true });

  // Newest first; the same day keeps the file order
  result.sort((a, b) => b.date.localeCompare(a.date) || a.url.localeCompare(b.url));
  await fs.writeFile(OUT_FILE, JSON.stringify({ videos: result }) + '\n');
  if (unknownLinks.size) console.log(`Links to unknown product folders (ignored): ${[...unknownLinks].join(', ')}`);
  if (failed.length) console.log(`${failed.length} failed:\n  ` + failed.join('\n  '));
  const count = (k: VideoKind) => result.filter((v) => v.kind === k).length;
  console.log(
    `\nWrote ${OUT_FILE}: ${result.length} videos (pre-order ${count('preOrder')}, real ${count('real')}, ` +
      `reviews ${count('review')}, lives ${count('live')}), ${result.filter((v) => v.products).length} linked to products, ` +
      `${shrunk} shrunk`,
  );
}

main().catch((e) => {
  console.error('FAILED:', e?.message ?? e);
  process.exit(1);
});
