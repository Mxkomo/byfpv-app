import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "server-only": new URL("./scripts/server-only-stub.ts", import.meta.url)
        .pathname,
    },
  },
  test: {
    include: ["scripts/aliexpress-market-offer-ingest.ts"],
    environment: "node",
    testTimeout: 30_000,
  },
});
