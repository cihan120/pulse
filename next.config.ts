import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    agentFeedback: true,
    serverActions: {
      // Posts can carry an image as a data URL of up to 1.5 MB
      // (MAX_IMAGE_DATA_URL_LENGTH); the default limit is 1 MB.
      bodySizeLimit: "2mb",
    },
  },
  images: {
    // Only post images go through the optimizer: uploads served by
    // src/app/images/posts/[id]/route.ts, and the demo images in public/mock.
    // Optimized copies live as long as the source's max-age (5 minutes for
    // uploads), so images of deleted posts drop out of the cache quickly.
    minimumCacheTTL: 300,
    localPatterns: [
      { pathname: "/images/posts/**", search: "" },
      { pathname: "/mock/**", search: "" },
    ],
  },
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
};

export default nextConfig;
