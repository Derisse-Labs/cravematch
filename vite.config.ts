import { fileURLToPath, URL } from "node:url";

import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";
import { VitePWA } from "vite-plugin-pwa";

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  const supabaseOrigin = env.VITE_SUPABASE_URL ? new URL(env.VITE_SUPABASE_URL).origin : null;

  // Workbox serialises these patterns into sw.js, so they must be literal RegExps (no closures).
  const supabasePatterns = [
    ...(supabaseOrigin ? [new RegExp(`^${escapeRegExp(supabaseOrigin)}/`)] : []),
    /\/(auth|rest|realtime|storage|functions|graphql)\/v1\//,
  ];

  return {
    resolve: {
      alias: {
        "@": fileURLToPath(new URL(".", import.meta.url)),
      },
    },
    server: {
      host: "0.0.0.0",
    },
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        // A new version takes over in the background; the reload waits until Home (spec 0009).
        registerType: "autoUpdate",
        injectRegister: false,
        includeAssets: ["favicon.svg", "apple-touch-icon.png"],
        manifest: {
          name: "CraveMatch",
          short_name: "CraveMatch",
          description: "Swipe Vietnamese dishes with a friend and eat the one you both like.",
          start_url: "/",
          scope: "/",
          display: "standalone",
          orientation: "portrait",
          background_color: "#f1f3ef",
          theme_color: "#1f6b45",
          icons: [
            { src: "pwa-192x192.png", sizes: "192x192", type: "image/png" },
            { src: "pwa-512x512.png", sizes: "512x512", type: "image/png" },
            { src: "pwa-512x512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
          ],
        },
        workbox: {
          // Only the app shell and static assets are precached.
          globPatterns: ["**/*.{js,css,html,svg,png,ico,woff2}"],
          globIgnores: ["presentation.html"],
          navigateFallback: "/index.html",
          navigateFallbackDenylist: [/^\/presentation\.html$/, /^\/(auth|rest|realtime|storage|functions|graphql)\/v1\//],
          cleanupOutdatedCaches: true,
          runtimeCaching: [
            // Supabase is never cached.
            ...supabasePatterns.map((urlPattern) => ({
              urlPattern,
              handler: "NetworkOnly" as const,
            })),
            {
              // Dish photos in public/foods/: cached on first view, not precached.
              urlPattern: /\/foods\/[^/]+\.webp$/,
              handler: "CacheFirst",
              options: {
                cacheName: "food-images",
                expiration: { maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 * 30 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
          ],
        },
      }),
    ],
  };
});
