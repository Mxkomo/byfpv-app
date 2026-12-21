import { defineConfig } from "vitest/config";
import { appSourceAlias, repoRoot } from "./alias";

export default defineConfig({
  resolve: {
    alias: [appSourceAlias],
  },
  // Paths below (include, setupFiles) are relative to the repository root.
  root: repoRoot,
  test: {
    // No test ever follows a real AliExpress affiliate link (src/lib/affiliate-link-guard.ts).
    setupFiles: ["./config/vitest/setup.affiliate-guard.ts"],
    include: ["scripts/aliexpress-smoke.ts"],
    testTimeout: 30_000,
  },
});
