import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Build into the workspace root so the existing Vercel project keeps
  // detecting `.next` while the Next.js application lives in `apps/web`.
  distDir: "../../.next",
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
