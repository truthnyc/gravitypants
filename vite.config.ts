// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { html5Runtime } from "./vite.html5-runtime";
import { mcpPlugin } from "@lovable.dev/mcp-js/stacks/tanstack/vite";
import { workflowsPlugin } from "@lovable.dev/workflows-sdk/vite";

export default defineConfig({
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
  vite: {
    plugins: [workflowsPlugin(), html5Runtime(), mcpPlugin()],
    // ffmpeg.wasm spins up its own worker via new URL(); pre-bundling breaks that path.
    optimizeDeps: { exclude: ["@ffmpeg/ffmpeg", "@ffmpeg/util"] },
    // Lets the dev preview be opened as aimante.co to check the second brand.
    server: { allowedHosts: ["aimante.co", "www.aimante.co"] },
  },
});
