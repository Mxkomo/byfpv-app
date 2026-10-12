import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // sharp only through the guard that restricts libvips to the JPEG/PNG/WebP
  // decoders (src/server/images/guarded-sharp.ts). Tests may build fixtures
  // with sharp directly.
  {
    files: ["**/*.{ts,tsx,js,mjs}"],
    ignores: ["src/server/images/guarded-sharp.ts", "**/*.test.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "sharp",
              message: "Importer sharp via src/server/images/guarded-sharp.ts (décodeurs limités à JPEG/PNG/WebP).",
            },
          ],
        },
      ],
    },
  },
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
