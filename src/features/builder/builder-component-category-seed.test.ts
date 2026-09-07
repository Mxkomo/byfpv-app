import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BUILDER_COMPONENT_ROUTE_SLUGS } from "./builder-component-routes";

const migration = readFileSync(
  "supabase/migrations/20260726200000_ensure_all_component_categories.sql",
  "utf8",
);

// digital-vtx-system was added after the original ensure-all migration
// shipped, so it is seeded in its own dedicated migration instead of
// editing an already-applied one.
const digitalVtxSystemMigration = readFileSync(
  "supabase/migrations/20260907120000_add_digital_vtx_system_category.sql",
  "utf8",
);

function getSeededCategorySlugs(sql: string) {
  return [...sql.matchAll(/^\s*\(\s*'([a-z-]+)',\s*$/gm)].map(
    ([, slug]) => slug,
  );
}

describe("builder component category seed", () => {
  it("seeds exactly every category in the canonical builder route registry", () => {
    expect(
      new Set([
        ...getSeededCategorySlugs(migration),
        ...getSeededCategorySlugs(digitalVtxSystemMigration),
      ]),
    ).toEqual(new Set(BUILDER_COMPONENT_ROUTE_SLUGS));
  });

  it("preserves existing reference rows when the migration is reapplied", () => {
    expect(migration).toContain("on conflict (slug) do nothing");
    expect(digitalVtxSystemMigration).toContain("on conflict (slug) do nothing");
  });
});
