import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The share-preview image reads its font from /assets at runtime; make sure Vercel bundles it.
  outputFileTracingIncludes: {
    "/p/[id]/opengraph-image": ["./assets/**/*"],
  },
};

export default nextConfig;
