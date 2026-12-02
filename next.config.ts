import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The engine reads data/bridged_adults.csv with fs at request time; make sure Vercel ships it.
  outputFileTracingIncludes: {
    "/api/plan": ["./data/bridged_adults.csv"],
  },
  cacheComponents: true,
  partialPrefetching: true,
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
