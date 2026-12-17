import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    // The web app's "@/..." import alias (apps/web/tsconfig.json).
    alias: { "@": fileURLToPath(new URL("./apps/web/src", import.meta.url)) },
  },
  test: {
    // Database tests start an in-memory Postgres (PGlite); allow for a busy CI machine.
    testTimeout: 20_000,
    include: ["packages/*/src/**/*.test.ts", "apps/*/src/**/*.test.ts"],
  },
});
