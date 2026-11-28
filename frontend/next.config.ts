import type { NextConfig } from "next";

const AGENT_URL = process.env.AGENT_URL ?? "http://localhost:8080";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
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

  // Compression can buffer streamed responses; keep the agent stream live.
  compress: false,

  // Proxy the agent through Next so the browser stays same-origin (no CORS).
  async rewrites() {
    return [
      {
        source: "/api/supportAgent",
        destination: `${AGENT_URL}/api/supportAgent`,
      },
    ];
  },
};

export default nextConfig;
