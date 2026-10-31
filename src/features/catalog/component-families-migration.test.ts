import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const migration = readFileSync(
  "supabase/migrations/20261031120000_add_component_families.sql",
  "utf8",
).replace(/\s+/g, " ");

const attachScript = readFileSync(
  "scripts/cloud/attach-product-families-2026-10-31.sql",
  "utf8",
);

/** (family slug, member slugs) of the `insert into family_plan values` block. */
function parseFamilyPlan() {
  const block = attachScript.slice(
    attachScript.indexOf("insert into family_plan values"),
    attachScript.indexOf("do $$"),
  );
  return [...block.matchAll(/\('([a-z0-9-]+)', '[a-z-]+', '[^']+', '[^']+',\s*array\[([^\]]+)\]\)/g)].map(
    ([, familySlug, members]) => ({
      familySlug,
      memberSlugs: [...members.matchAll(/'([a-z0-9-]+)'/g)].map(([, slug]) => slug),
    }),
  );
}

describe("component families migration", () => {
  it("adds a public family table and an optional family_id in the variant's own category", () => {
    expect(migration).toContain("create table public.component_families");
    expect(migration).toContain("alter table public.components add column family_id uuid;");
    expect(migration).toContain(
      "foreign key (family_id, category_id) references public.component_families(id, category_id)",
    );
  });

  it("allows one active variant per combination of axes, a missing value counting as a value", () => {
    expect(migration).toContain("create unique index components_family_variant_axes_key");
    for (const axis of [
      "connector_type",
      "polarization",
      "antenna_length_mm",
      "kv",
      "rotation_direction",
    ]) {
      expect(migration).toContain(`(coalesce(specifications -> '${axis}', 'null'::jsonb))`);
    }
    expect(migration).toContain(
      "nulls not distinct where family_id is not null and catalog_status = 'active'",
    );
  });

  it("keeps family slugs, component slugs and aliases in one namespace", () => {
    expect(migration).toContain("component_families_slug_namespace_conflict");
    expect(migration).toContain("component_slug_aliases_family_slug_conflict");
    expect(migration).toContain("components_slug_family_conflict");
  });

  it("is publicly readable only while a variant is active", () => {
    expect(migration).toContain(
      "grant select on table public.component_families to anon, authenticated",
    );
    expect(migration).toContain("component.catalog_status = 'active'");
    expect(migration).not.toMatch(/grant[^;]*(insert|update|delete)[^;]*component_families/i);
  });
});

describe("product families attach plan", () => {
  const plan = parseFamilyPlan();

  it("lists the 17 families with at least two members each", () => {
    expect(plan).toHaveLength(17);
    for (const family of plan) {
      expect(family.memberSlugs.length, family.familySlug).toBeGreaterThanOrEqual(2);
    }
  });

  it("puts every variant in one family at most, never under its own slug", () => {
    const members = plan.flatMap((family) => family.memberSlugs);
    expect(new Set(members).size).toBe(members.length);
    for (const family of plan) {
      expect(members).not.toContain(family.familySlug);
    }
  });

  it("leaves out the XING2 CW variant, whose rotation has no source", () => {
    expect(plan.flatMap((family) => family.memberSlugs)).not.toContain(
      "iflight-xing2-2207-1750kv-cw",
    );
  });
});
