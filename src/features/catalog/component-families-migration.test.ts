import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const migration = readFileSync(
  "supabase/migrations/20261031120000_add_component_families.sql",
  "utf8",
).replace(/\s+/g, " ");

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
