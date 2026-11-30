import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // per caricare il logo (massimo 2 MB, più il contorno del modulo)
  experimental: { serverActions: { bodySizeLimit: "3mb" } },
  // il programma dell'app va sempre ricontrollato, per ricevere gli aggiornamenti
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }],
      },
    ];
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
