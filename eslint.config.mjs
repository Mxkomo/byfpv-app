import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Supabase CLI local runtime state (regenerated on `supabase start`).
    "supabase/.temp/**",
    // Vercel CLI build output (regenerated on `vercel build`), analogous to .next/.
    ".vercel/**",
    // Agent-tool worktrees (isolation: "worktree") are separate checkouts
    // with their own node_modules — not part of this project's source.
    ".claude/worktrees/**",
  ]),
]);

export default eslintConfig;
