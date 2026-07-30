import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BUILDER_COMPONENT_ROUTE_SLUGS } from "./builder-component-routes";

const migration = readFileSync(
  "supabase/migrations/20260726200000_ensure_all_component_categories.sql",
  "utf8",
);

function getSeededCategorySlugs(sql: string) {
  return [...sql.matchAll(/^\s*\(\s*'([a-z-]+)',\s*$/gm)].map(
    ([, slug]) => slug,
  );
}

describe("builder component category seed", () => {
  it("seeds exactly every category in the canonical builder route registry", () => {
    expect(new Set(getSeededCategorySlugs(migration))).toEqual(
      new Set(BUILDER_COMPONENT_ROUTE_SLUGS),
    );
  });

  it("preserves existing reference rows when the migration is reapplied", () => {
    expect(migration).toContain("on conflict (slug) do nothing");
  });
});
