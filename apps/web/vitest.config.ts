import { defineConfig } from "vitest/config";
import { fileURLToPath, URL } from "node:url";

export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify("test") },
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "@data": fileURLToPath(new URL("../../scientific-data", import.meta.url)),
      // Module virtuel fourni par vite-plugin-pwa : remplacé par une doublure en test.
      "virtual:pwa-register/react": fileURLToPath(new URL("./src/tests/mocks/pwa-register.ts", import.meta.url)),
    },
  },
  test: {
    environment: "happy-dom",
    globals: false,
    include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
    setupFiles: ["src/tests/setup.ts"],
    css: false,
  },
});
