import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "server-only": new URL("./scripts/server-only-stub.ts", import.meta.url)
        .pathname,
    },
  },
  test: {
    include: ["scripts/provider-product-publication-smoke.ts"],
    environment: "node",
  },
});
