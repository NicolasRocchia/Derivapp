import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";
import path from "node:path";

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // Una versión nueva no se aplica sola: con "autoUpdate" el plugin recarga la página,
      // y una recarga a mitad de marcar un lote haría perder las esquinas. La app avisa
      // y el aplicador actualiza cuando quiere.
      registerType: "prompt",
      // El registro es manual, en src/lib/versionNueva.ts.
      injectRegister: null,
      // El manifiesto ya está escrito a mano en public/.
      manifest: false,
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,png,woff2,webmanifest}"],
        // La 404 es para Cloudflare, no para guardar en el teléfono.
        globIgnores: ["404.html"],
        navigateFallback: "/index.html",
        // La política de privacidad de la app es una página aparte: sin esto, quien tiene
        // la web instalada vería la app en lugar de la política.
        navigateFallbackDenylist: [/^\/privacidad/],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        runtimeCaching: [
          {
            // Las imágenes del mapa que ya se vieron quedan guardadas: sin señal, el
            // lote se sigue viendo sobre su imagen satelital. El pronóstico no pasa por
            // acá: la app guarda el último por su cuenta.
            urlPattern: /^https:\/\/server\.arcgisonline\.com\/ArcGIS\/rest\/services\/.+\/MapServer\/tile\//,
            handler: "CacheFirst",
            options: {
              cacheName: "imagenes-del-mapa",
              expiration: { maxEntries: 600, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [200] },
            },
          },
        ],
      },
    }),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  // Puerto propio, para no chocar con el dev server de otros proyectos.
  server: { port: 5175, strictPort: true },
  preview: { port: 4175, strictPort: true },
});
