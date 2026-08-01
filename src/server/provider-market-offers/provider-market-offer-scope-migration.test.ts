import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const migrationPath =
  "supabase/migrations/20260731213925_add_provider_market_offer_scope.sql";
const bundleProvenanceMigrationPath =
  "supabase/migrations/20260801090000_restore_component_bundle_market_offer_variant_provenance.sql";

function migrationSql() {
  return readFileSync(migrationPath, "utf8");
}

function bundleProvenanceMigrationSql() {
  return readFileSync(bundleProvenanceMigrationPath, "utf8");
}

describe("provider market offer scope migration", () => {
  it("backfills historical provider-product offers conservatively as listings", () => {
    const sql = migrationSql();

    expect(sql).toContain("offer_scope text not null default 'listing'");
    expect(sql).not.toMatch(/offer_scope[^\n]*default 'variant'/);
    expect(sql).not.toMatch(/update\s+private\.provider_product_market_offers/i);
  });

  it("requires a real provider variant for a variant-level offer", () => {
    const sql = migrationSql();

    expect(sql).toContain("offer_scope in ('listing', 'variant')");
    expect(sql).toContain("offer_scope = 'listing' and provider_variant_id is null");
    expect(sql).toContain("offer_scope = 'variant' and provider_variant_id is not null");
    expect(sql).toContain(
      "references private.provider_product_variants(id, provider_product_id)",
    );
  });

  it("keeps one logical offer per listing or provider variant and market", () => {
    const sql = migrationSql();

    expect(sql).toContain("provider_product_market_offers_listing_country_key");
    expect(sql).toContain("(provider_product_id, country_code)");
    expect(sql).toContain("where offer_scope = 'listing'");
    expect(sql).toContain("provider_product_market_offers_variant_country_key");
    expect(sql).toContain("(provider_variant_id, country_code)");
    expect(sql).toContain("where offer_scope = 'variant'");
  });

  it("preserves scope when an offer is materialized for a public bundle", () => {
    const sql = `${migrationSql()}\n${bundleProvenanceMigrationSql()}`;

    expect(sql).toContain(
      "alter table public.component_bundle_market_offers",
    );
    expect(sql).toContain("offer_scope text not null default 'catalog-item'");
    expect(sql).toContain(
      "offer_scope in ('listing', 'variant', 'catalog-item')",
    );
    expect(sql).toContain("add column provider_variant_id uuid null");
    expect(sql).toContain(
      "offer_scope = 'variant' and provider_variant_id is not null",
    );
    expect(sql).toContain(
      "references private.provider_product_variants(id)",
    );
  });
});
