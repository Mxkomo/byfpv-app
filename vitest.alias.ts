import { fileURLToPath } from "node:url";

/** Resolves `@/…` to `src/…`, like the `paths` entry of tsconfig.json that
 * Next applies in the app. Without it, Vitest could only load `@/` imports
 * that a test happened to vi.mock by that exact string. */
export const appSourceAlias = {
  find: /^@\//,
  replacement: fileURLToPath(new URL("./src/", import.meta.url)),
};
