import fs from "node:fs";
import path from "node:path";
import { defineConfig } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";

// favicon.ico lives at the root of the Vite project (src/web/). Serve it from
// there in dev and include it in the build, so there is only one source.
const faviconPath = path.resolve(import.meta.dirname, "favicon.ico");

function rootFavicon() {
  const serve = (_req, res) => {
    res.setHeader("Content-Type", "image/x-icon");
    res.setHeader("Cache-Control", "no-cache");
    fs.createReadStream(faviconPath).pipe(res);
  };
  return {
    name: "root-favicon",
    configureServer(server) {
      server.middlewares.use("/favicon.ico", serve);
    },
    configurePreviewServer(server) {
      server.middlewares.use("/favicon.ico", serve);
    },
    generateBundle() {
      this.emitFile({
        type: "asset",
        fileName: "favicon.ico",
        source: fs.readFileSync(faviconPath),
      });
    },
  };
}

// The built bundle is written into src/site/, which Flask already serves.
export default defineConfig({
  plugins: [svelte(), rootFavicon()],
  publicDir: false,
  base: "/",
  build: {
    outDir: "../site",
    emptyOutDir: true,
  },
  server: {
    port: 5173,
    // The dev server proxy means the same /v1, /api, /tools and /environment
    // URLs work in both dev and production.
    proxy: {
      // In dev, talk to LM Studio directly on its usual port. In production
      // the same /v1 path is served by Flask, which relays to port 1234.
      "/v1": "http://localhost:1234",
      "/api": "http://localhost:8080",
      "/tools": "http://localhost:8080",
      "/environment": "http://localhost:8080",
    },
  },
});
