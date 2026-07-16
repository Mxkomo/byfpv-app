import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "server-only": new URL("./scripts/server-only-stub.ts", import.meta.url)
        .pathname,
    },
  },
  test: {
    include: ["scripts/public-component-market-offers-smoke.ts"],
    environment: "node",
  },
});
