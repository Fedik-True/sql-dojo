import { defineConfig } from "vitest/config";

export default defineConfig({
  // relative paths, so the build works on GitHub Pages under /sql-dojo/ and anywhere else
  base: "./",
  // the courier data is bundled as text, about 600 KB before gzip; that's expected
  build: { chunkSizeWarningLimit: 1024 },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
  },
});
