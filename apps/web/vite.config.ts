import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { fileURLToPath, URL } from "node:url";
import { readFileSync } from "node:fs";

const pkg = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")) as { version: string };
const DATA_DIR = fileURLToPath(new URL("../../scientific-data", import.meta.url));

// https://vite.dev/config/
const BASE = process.env.VITE_BASE || "/";

export default defineConfig({
  base: BASE,
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  plugins: [
    react(),
    VitePWA({
      registerType: "prompt",
      // Le portail publie l'application sous /nexus-lab/app/ : sans `base` explicite, Workbox
      // génère un enregistrement sur `/sw.js` (racine du site, hors périmètre de l'application),
      // ce qui casse le mode hors ligne, l'installation PWA et les mises à jour.
      base: BASE,
      scope: BASE,
      includeAssets: ["favicon.svg", "icons/*.png", "icons/*.svg"],
      manifest: {
        id: "/nexus-lab/app/",
        name: "NEXUS LAB — Arkanos",
        short_name: "NEXUS LAB",
        description:
          "Laboratoire scientifique numérique : éléments, molécules, réactions, matériaux, BioLab, assistant pédagogique et projets. Fonctionne hors ligne.",
        lang: "fr",
        dir: "ltr",
        start_url: ".",
        scope: ".",
        display: "standalone",
        orientation: "any",
        background_color: "#04060d",
        theme_color: "#04060d",
        categories: ["education", "science"],
        icons: [
          { src: "icons/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icons/icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "icons/icon-512-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        // L'app shell, les données élémentaires, la bibliothèque initiale et RDKit WASM
        // sont pré-cachés : Molecule Studio reste 100 % fonctionnel hors ligne.
        cleanupOutdatedCaches: true,
        globPatterns: ["**/*.{js,css,html,svg,png,woff2,json,wasm}"],
        maximumFileSizeToCacheInBytes: 10 * 1024 * 1024,
        navigateFallback: "index.html",
        runtimeCaching: [
          {
            // Données PubChem consultées en ligne : réseau d'abord, cache en secours
            // (identifiées comme « donnée externe, potentiellement périmée » dans l'UI).
            urlPattern: /^https:\/\/pubchem\.ncbi\.nlm\.nih\.gov\/rest\/pug\//,
            handler: "NetworkFirst",
            options: {
              cacheName: "nexus-pubchem",
              networkTimeoutSeconds: 8,
              expiration: { maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
      devOptions: { enabled: false },
    }),
  ],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      // Jeux de données scientifiques versionnés à la racine du monorepo (scientific-data/).
      "@data": DATA_DIR,
    },
  },
  server: {
    host: "0.0.0.0",
    port: 5173,
    strictPort: true,
    // Autorise l'aperçu via un hôte proxy (e2b.app) — sans secret, sans allowlist stricte.
    allowedHosts: true,
  },
  preview: {
    host: "0.0.0.0",
    port: 4173,
    strictPort: true,
    allowedHosts: true,
  },
  build: {
    target: "es2022",
    sourcemap: false,
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        // Vite 8 (Rolldown) : l'ancienne forme objet de manualChunks n'existe plus.
        advancedChunks: {
          groups: [{ name: "react", test: /node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/ }],
        },
      },
    },
  },
  worker: {
    format: "es",
  },
});
