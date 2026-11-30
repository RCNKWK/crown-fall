import { defineConfig } from "vite";
export default defineConfig({
  root: "client",
  base: "./",
  build: { outDir: "../dist", emptyOutDir: true },
  server: {
    port: 5174,
    strictPort: true,
    proxy: { "/ws": { target: "ws://127.0.0.1:2568", ws: true } },
  },
});
