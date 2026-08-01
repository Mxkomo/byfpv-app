import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const migration = readFileSync(
  new URL(
    "../../../supabase/migrations/20260801114956_add_public_component_slug_aliases.sql",
    import.meta.url,
  ),
  "utf8",
).replaceAll(/\s+/g, " ");
const concurrencyMigration = readFileSync(
  new URL(
    "../../../supabase/migrations/20260801121441_harden_public_component_slug_namespace_concurrency.sql",
    import.meta.url,
  ),
  "utf8",
).replaceAll(/\s+/g, " ");

describe("public component slug alias migration", () => {
  it("stores public aliases and private append-only identity events", () => {
    expect(migration).toContain("create table public.component_slug_aliases");
    expect(migration).toContain("constraint component_slug_aliases_alias_slug_key unique (alias_slug)");
    expect(migration).toContain("references public.components(id) on delete restrict");
    expect(migration).toContain("create table private.public_component_identity_events");
    expect(migration).toContain("constraint public_component_identity_events_equivalent_key unique");
    expect(migration).toContain("revoke all on table private.public_component_identity_events from public, anon, authenticated");
  });

  it("prevents collisions between aliases and canonical slugs in both directions", () => {
    expect(migration).toContain("component_slug_aliases_canonical_slug_conflict");
    expect(migration).toContain("components_slug_alias_conflict");
    expect(migration).toContain("components_enforce_slug_alias_integrity");
  });

  it("serializes both trigger directions through the same advisory namespace", () => {
    const lockExpression =
      "pg_catalog.hashtextextended( 'byfpv:public-component-slug:v1:' || new.";

    expect(concurrencyMigration).toContain(
      "create or replace function public.enforce_component_slug_alias_integrity()",
    );
    expect(concurrencyMigration).toContain(
      "create or replace function public.enforce_component_canonical_slug_integrity()",
    );
    expect(concurrencyMigration).toContain(`${lockExpression}alias_slug, 0`);
    expect(concurrencyMigration).toContain(`${lockExpression}slug, 0`);
    expect(concurrencyMigration.match(/pg_catalog\.pg_advisory_xact_lock/g))
      .toHaveLength(2);
  });
});
