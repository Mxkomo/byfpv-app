import { defineConfig } from "vitest/config";
import { appSourceAlias } from "./vitest.alias";

export default defineConfig({
  resolve: {
    alias: [
      appSourceAlias,
      {
        find: "server-only",
        replacement: new URL("./scripts/server-only-stub.ts", import.meta.url)
          .pathname,
      },
    ],
  },
  test: {
    include: ["scripts/aliexpress-market-offer-ingest-smoke.ts"],
    environment: "node",
  },
});
