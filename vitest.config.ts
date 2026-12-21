import { defineConfig, configDefaults } from "vitest/config";
import { appSourceAlias } from "./config/vitest/alias";

export default defineConfig({
  resolve: {
    alias: [appSourceAlias],
  },
  test: {
    // No test ever follows a real AliExpress affiliate link (src/lib/affiliate-link-guard.ts).
    setupFiles: ["./config/vitest/setup.affiliate-guard.ts"],
    // next-intl's middleware bundle does a bare `import ... from "next/server"`
    // (no extension). Next.js has no "exports" map for that subpath, so
    // Node's native ESM loader (what Vitest uses for externalized deps)
    // refuses to resolve it — only bundler-style resolvers (webpack,
    // Turbopack, Vite) tolerate that. Inlining routes it through Vite's
    // resolver instead, where it works.
    server: {
      deps: {
        inline: [/next-intl/],
      },
    },
    // Agent-tool worktrees (isolation: "worktree") land under
    // .claude/worktrees/ inside this repo — they're separate checkouts
    // with their own node_modules and test files, not part of this
    // project's suite. Without this, Vitest's default recursive discovery
    // picks them up too, mixing another worktree's (possibly stale)
    // results into this one's.
    exclude: [...configDefaults.exclude, "**/.claude/worktrees/**"],
  },
});
