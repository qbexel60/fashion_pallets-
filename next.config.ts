import type { NextConfig } from 'next';

// The shop's Cloudflare R2 bucket. R2_PUBLIC_URL may point at it (r2.dev or a custom image domain); builds without
// it, such as Vercel previews, use the bucket's public r2.dev address, which every gallery URL already contains.
// Only these hosts may go through the image optimizer, so other buckets can't use up the site's image quota.
const SHOP_BUCKET_HOST = 'pub-eb71238d18534cf6afe3735eac0beddc.r2.dev';

const r2Host = (() => {
  try {
    return process.env.R2_PUBLIC_URL ? new URL(process.env.R2_PUBLIC_URL).hostname : null;
  } catch {
    return null;
  }
})();

const imageHosts = [...new Set([r2Host, SHOP_BUCKET_HOST].filter((host): host is string => Boolean(host)))];

const nextConfig: NextConfig = {
  images: {
    remotePatterns: imageHosts.map((hostname) => ({ protocol: 'https' as const, hostname })),
    // Only the default quality, so the optimizer can't be asked for many variants of one image.
    qualities: [75],
  },
};

export default nextConfig;
