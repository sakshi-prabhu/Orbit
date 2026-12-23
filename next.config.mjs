/** @type {import('next').NextConfig} */
const nextConfig = {
  /* config options here */
  cacheComponents: true,
  // The service worker must never be cached, so browsers always pick up the latest version.
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ];
  },
  // The assistant used to have its own page; old bookmarks open Today, where it is now.
  async redirects() {
    return [{ source: "/assistant", destination: "/today", permanent: false }];
  },
  partialPrefetching: true,
  turbopack: {
    // The project root is this folder (ignores a stray package-lock.json in the home folder).
    root: import.meta.dirname,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
