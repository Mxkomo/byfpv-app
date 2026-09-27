import { defineConfig } from "vitest/config";
import { appSourceAlias } from "./vitest.alias";

export default defineConfig({
  resolve: {
    alias: [appSourceAlias],
  },
  test: {
    include: ["scripts/aliexpress-smoke.ts"],
    testTimeout: 30_000,
  },
});
