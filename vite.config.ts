import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import * as fs from "fs";
import * as path from "path";

function localThemeManifestPlugin(): Plugin {
  const localThemeFile = path.resolve(__dirname, "komari-theme.json");
  return {
    name: "local-liberty-city-manifest",
    apply: "serve",
    enforce: "pre",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (!req.url) return next();
        const url = new URL(req.url, "http://localhost");
        if (!url.pathname.endsWith("/themes/LibertyCity/komari-theme.json")) {
          return next();
        }
        fs.readFile(localThemeFile, (err, data) => {
          if (err) {
            res.statusCode = 404;
            res.end(JSON.stringify({ error: "Manifest not found" }));
            return;
          }
          res.statusCode = 200;
          res.setHeader("Content-Type", "application/json; charset=utf-8");
          res.setHeader("Cache-Control", "no-store");
          res.end(data);
        });
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const base = process.env.VITE_BASE_URL || env.VITE_BASE_URL || "/";
  const apiTarget = process.env.VITE_API_TARGET || env.VITE_API_TARGET || "";

  return {
    base,
    plugins: [localThemeManifestPlugin(), react(), tailwindcss()],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
    build: {
      outDir: "dist",
      assetsDir: "assets",
      chunkSizeWarningLimit: 1200,
      rollupOptions: {
        output: {
          // Avoid leading underscore in chunk filenames for Go embed compatibility
          chunkFileNames: "assets/chunk-[name]-[hash].js",
          entryFileNames: "assets/entry-[name]-[hash].js",
          assetFileNames: "assets/asset-[name]-[hash][extname]",
        },
      },
    },
    server: apiTarget
      ? {
          proxy: {
            "/api": {
              target: apiTarget,
              changeOrigin: true,
              rewriteWsOrigin: true,
              ws: true,
            },
            "/themes": {
              target: apiTarget,
              changeOrigin: true,
            },
          },
        }
      : undefined,
  };
});
