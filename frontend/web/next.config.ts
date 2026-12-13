import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Build into the frontend workspace root so Vercel (root = frontend/)
  // detects `.next` while the Next.js application lives in `web/`.
  distDir: "../.next",
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    agentUpgrade: "security",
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
