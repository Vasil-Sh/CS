import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { VitePWA } from "vite-plugin-pwa";
import { visualizer } from "rollup-plugin-visualizer";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [
    // viteSourceLocator disabled — caused React double-mount & DOM conflicts
    react(),
    ...(mode === "production"
      ? [
          VitePWA({
            registerType: "autoUpdate",
            includeAssets: [
              "favicon.svg",
              "favicon.ico",
              "apple-touch-icon.png",
              "robots.txt",
              "sitemap.xml",
              "assets/og-image.svg",
            ],
            manifest: {
              name: "MatchIQ — Betting Analytics",
              short_name: "MatchIQ",
              description:
                "Професійна аналітика ставок на CS2. EV-детектор, алгоритм Келлі, трекінг банкролу та AI-рекомендації.",
              theme_color: "#070c18",
              background_color: "#070c18",
              display: "standalone",
              orientation: "portrait-primary",
              start_url: "/",
              icons: [
                {
                  src: "/assets/icon-192.png",
                  sizes: "192x192",
                  type: "image/png",
                },
                {
                  src: "/assets/icon-512.png",
                  sizes: "512x512",
                  type: "image/png",
                },
                {
                  src: "/assets/icon-512.png",
                  sizes: "512x512",
                  type: "image/png",
                  purpose: "maskable",
                },
              ],
            },
            workbox: {
              globPatterns: ["**/*.{js,css,html,ico,png,svg,woff2}"],
              // the screen illustrations (~40 MB of PNG, some over 2 MB) are not precached: the over-2-MB ones made
              // the production build fail, and every install would download all of them. They cache on first view instead.
              globIgnores: [
                "assets/{analytics,goals,profile,records,strategies,telegram,share-poster,public-profile,matches}/**",
                "assets/*.png",
                "splash/**",
              ],
              runtimeCaching: [
                {
                  urlPattern: ({ url }) =>
                    url.origin === self.location.origin &&
                    /^\/assets\/.+\.(png|jpe?g|webp)$/i.test(url.pathname),
                  handler: "CacheFirst",
                  options: {
                    cacheName: "illustrations",
                    expiration: { maxEntries: 120, maxAgeSeconds: 30 * 86400 },
                  },
                },
                {
                  urlPattern: /^https:\/\/api\.cstest\.pp\.ua\/.*/i,
                  handler: "NetworkFirst",
                  options: {
                    cacheName: "api-cache",
                    expiration: { maxEntries: 50, maxAgeSeconds: 300 },
                  },
                },
                {
                  urlPattern:
                    /^https:\/\/cs-backend-production.*\.up\.railway\.app\/.*/i,
                  handler: "NetworkFirst",
                  options: {
                    cacheName: "backend-api-cache",
                    expiration: { maxEntries: 100, maxAgeSeconds: 120 },
                  },
                },
              ],
            },
          }),
        ]
      : []),
    ...(mode === "analyze"
      ? [
          visualizer({
            open: true,
            filename: "dist/stats.html",
            gzipSize: true,
            brotliSize: true,
          }),
        ]
      : []),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    proxy: {
      "/api": "http://localhost:3001",
    },
  },
}));
