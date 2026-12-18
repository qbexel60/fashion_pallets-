// Renders the four home-hero pictures to small AVIF and WebP files for src/components/HeroImage.tsx.
//
//   node scripts/build-hero-images.mjs
//
// The sources in assets-src/hero are Figma exports (a cut-out photo with a soft drop shadow) saved as 1-5 MB SVGs.
// Browsers had to download and decode those on every first visit, so they are no longer served from public/. Run this
// again only when one of the SVGs changes, then commit the files it writes to src/assets/hero. sharp comes with
// Next.js, so it is not listed in package.json.
import { mkdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'assets-src/hero');
const OUT = path.join(ROOT, 'src/assets/hero');

// The widths cover the CSS widths in HeroDoor (bag 190/280/320 px, make-up 160/240/280 px, shoe and watch
// 120/200/240 px) at the pixel densities of common phones and desktops
const IMAGES = [
  { svg: 'bag-s.svg', name: 'bag', widths: [320, 480, 640] },
  { svg: 'make-up.svg', name: 'makeup', widths: [320, 480, 640] },
  { svg: 'shoe-s.svg', name: 'shoe', widths: [240, 320, 480] },
  { svg: 'watch-s.svg', name: 'watch', widths: [240, 320, 480] },
];

// Each SVG is drawn once at this width, twice the largest output, then scaled down, so edges and shadows stay smooth
const MASTER_WIDTH = 1280;

const kb = async (file) => ((await stat(file)).size / 1024).toFixed(1);

await mkdir(OUT, { recursive: true });
for (const { svg, name, widths } of IMAGES) {
  const file = path.join(SRC, svg);
  const { width } = await sharp(file).metadata();
  const master = await sharp(file, { density: (72 * MASTER_WIDTH) / width, limitInputPixels: false })
    .resize({ width: MASTER_WIDTH })
    .png()
    .toBuffer();
  for (const w of widths) {
    const image = sharp(master).resize({ width: w });
    const avif = path.join(OUT, `${name}-${w}.avif`);
    const webp = path.join(OUT, `${name}-${w}.webp`);
    await image.clone().avif({ quality: 60, effort: 6 }).toFile(avif);
    await image.clone().webp({ quality: 82, alphaQuality: 90, effort: 6, smartSubsample: true }).toFile(webp);
    console.log(`${name}-${w}: AVIF ${await kb(avif)} KB, WebP ${await kb(webp)} KB`);
  }
}
console.log('Hero images written to', path.relative(ROOT, OUT));
