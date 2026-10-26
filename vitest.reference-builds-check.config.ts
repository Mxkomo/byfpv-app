import { defineConfig } from "vitest/config";
import { appSourceAlias } from "./vitest.alias";

export default defineConfig({
  resolve: {
    alias: [
      appSourceAlias,
      {
        find: "server-only",
        replacement: new URL("./scripts/server-only-stub.ts", import.meta.url).pathname,
      },
    ],
  },
  test: {
    // No test ever follows a real AliExpress affiliate link (src/lib/affiliate-link-guard.ts).
    setupFiles: ["./vitest.setup.affiliate-guard.ts"],
    include: ["scripts/reference-builds-check.ts"],
    environment: "node",
    server: { deps: { inline: [/next-intl/] } },
  },
});
