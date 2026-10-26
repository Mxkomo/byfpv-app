import { defineConfig } from "vitest/config";
import { appSourceAlias } from "./vitest.alias";

export default defineConfig({
  resolve: {
    alias: [appSourceAlias],
  },
  test: {
    // No test ever follows a real AliExpress affiliate link (src/lib/affiliate-link-guard.ts).
    setupFiles: ["./vitest.setup.affiliate-guard.ts"],
    include: ["scripts/aliexpress-smoke.ts"],
    testTimeout: 30_000,
  },
});
