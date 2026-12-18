import type { NextConfig } from 'next';
import { imageHosts } from './src/lib/placeholder';

// experimental.inlineCss was measured (Lighthouse mobile, / and /products/list) and left off: the page HTML grew
// from about 13 KB to 52 KB (gzip; the stylesheet was in it three times) and first paint came later, not sooner.
const nextConfig: NextConfig = {
  images: {
    // Only the shop's R2 bucket (and the host of R2_PUBLIC_URL) may go through the image optimizer, so other
    // buckets can't use up the site's image quota. The shop checks product photos against the same list.
    remotePatterns: imageHosts().map((hostname) => ({ protocol: 'https' as const, hostname })),
    // Only the default quality, so the optimizer can't be asked for many variants of one image.
    qualities: [75],
    // Optimized copies are kept for 31 days: R2 files never change (new photos get new names).
    minimumCacheTTL: 2678400,
    // Next's default widths plus 320 and 480. A shop card on a phone (148-166 px wide) then loads 320 instead of 384
    // on most 1.75-2x phones and 480 instead of 640 at 2.6-3x: about 30-40% fewer bytes, and never narrower than the
    // screen draws it. Costs a few dozen more transformations a month (two more widths of each card photo).
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 320, 384, 480],
  },
  async rewrites() {
    return {
      beforeFiles: [
        // /products/list?tab=stock is the static Stock page; the address in the browser stays the same.
        {
          source: '/products/list',
          has: [{ type: 'query', key: 'tab', value: 'stock' }],
          destination: '/products/list/stock',
        },
      ],
    };
  },
};

export default nextConfig;
