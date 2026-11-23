import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // Stops <Link> prefetches from executing dynamic data work such as getListing(), so a prefetch
  // can no longer record a LISTING_VIEW demand event (which would inflate view counts).
  partialPrefetching: true,
  experimental: {
    // unauthorized(): a guarded page under an open auth card stops with src/app/unauthorized.tsx instead of
    // redirecting to itself again.
    authInterrupts: true,
    // Photos arrive through Server Actions. The largest form is a listing: MAX_PHOTOS_LISTING (6) x 5MB = 30MB,
    // plus form fields and multipart overhead, so keep this above that.
    serverActions: { bodySizeLimit: "32mb" },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
