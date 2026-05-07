import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import tailwindcss from "@tailwindcss/vite";

// https://vite.dev/config/
//
// ╔══════════════════════════════════════════════════════════════════════════════╗
// ║  IMPORTANT — READ BEFORE EDITING                                           ║
// ║                                                                            ║
// ║  The `server` and `build` blocks below are LOCKED configuration managed    ║
// ║  by the platform. DO NOT modify, remove, or reorder any values inside      ║
// ║  these blocks. Changing them WILL break the dev server, preview, and        ║
// ║  deployment pipeline.                                                      ║
// ║                                                                            ║
// ║  You ARE allowed to:                                                       ║
// ║    - Add or remove Vite plugins in the `plugins` array                     ║
// ║    - Add or modify path aliases in `resolve.alias`                         ║
// ║    - Add NEW top-level config keys (e.g. `css`, `define`, `optimizeDeps`)  ║
// ║                                                                            ║
// ║  You MUST NOT:                                                             ║
// ║    - Change anything inside the `server` block                             ║
// ║    - Change `build.outDir` or `build.emptyOutDir`                          ║
// ║    - Change or remove the `build.rollupOptions.onwarn` handler             ║
// ║    - Wrap or override the exported config in a way that drops these values ║
// ╚══════════════════════════════════════════════════════════════════════════════╝

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],

  // ── LOCKED: server ── DO NOT MODIFY THIS BLOCK ──────────────────────────
  server: {
		host: "0.0.0.0",      // LOCKED — required for container networking
		port: 5173,            // LOCKED — mapped by the platform
		strictPort: true,      // LOCKED — must not fallback to another port
		hmr: true,             // LOCKED — hot-module-reload must stay enabled
		allowedHosts: [".e2b.app", "localhost", "127.0.0.1", ".qwikbuild.com", ".qwikbuild.site"], // LOCKED
	},
  // ── END LOCKED: server ──────────────────────────────────────────────────

  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      "@shared": path.resolve(__dirname, "../shared"),
    },
  },

  // ── LOCKED: build ── DO NOT MODIFY THIS BLOCK ──────────────────────────
  build: {
    outDir: path.resolve(__dirname, "..", "dist"),  // LOCKED — deployment reads from ../dist
    emptyOutDir: true,                               // LOCKED — must clean before build
    rollupOptions: {
      // LOCKED — promotes "is not exported by" warnings to hard errors
      onwarn(warning, defaultHandler) {
        if (typeof warning.message === "string" && warning.message.includes("is not exported by")) {
          throw new Error(warning.message);
        }
        defaultHandler(warning);
      },
    },
  },
  // ── END LOCKED: build ──────────────────────────────────────────────────
});
