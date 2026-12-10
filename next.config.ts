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
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
};

export default nextConfig;
