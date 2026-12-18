import type { NextConfig } from 'next';

// Host of the shop's Cloudflare R2 bucket (from R2_PUBLIC_URL, e.g. pub-xxxx.r2.dev or a custom image domain).
// Only this host may go through the image optimizer, so other buckets can't use up the site's image quota.
const r2Host = (() => {
  try {
    return process.env.R2_PUBLIC_URL ? new URL(process.env.R2_PUBLIC_URL).hostname : null;
  } catch {
    return null;
  }
})();

const nextConfig: NextConfig = {
  images: {
    remotePatterns: r2Host ? [{ protocol: 'https', hostname: r2Host }] : [],
    // Only the default quality, so the optimizer can't be asked for many variants of one image.
    qualities: [75],
  },
};

export default nextConfig;
