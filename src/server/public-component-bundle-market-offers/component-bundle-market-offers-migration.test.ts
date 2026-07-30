import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const migration = fs
  .readFileSync(
    path.join(
      process.cwd(),
      "supabase/migrations/20260726220000_add_component_bundle_market_offers.sql",
    ),
    "utf8",
  )
  .replace(/\s+/g, " ")
  .toLowerCase();

describe("component bundle market offers migration", () => {
  it("creates an immutable public bundle target with market uniqueness", () => {
    expect(migration).toContain(
      "create table public.component_bundle_market_offers",
    );
    expect(migration).toContain(
      "references public.component_bundles(id) on delete restrict",
    );
    expect(migration).toContain(
      "unique (public_bundle_id, country_code)",
    );
    expect(migration).toContain(
      "component_bundle_market_offers_price_pair_check",
    );
    expect(migration).toContain(
      "component_bundle_market_offers_country_availability_idx",
    );
    expect(migration).not.toMatch(
      /update public\.component_bundle_market_offers/,
    );
    expect(migration).not.toMatch(
      /insert into public\.component_bundle_market_offers/,
    );
  });

  it("exposes only read access and preserves withdrawn bundle snapshots", () => {
    expect(migration).toContain(
      "alter table public.component_bundle_market_offers enable row level security",
    );
    expect(migration).toContain(
      "grant select on table public.component_bundle_market_offers to anon, authenticated",
    );
    expect(migration).toContain(
      "create policy component_bundle_market_offers_public_read",
    );
    expect(migration).toContain(
      "create policy component_bundles_public_read on public.component_bundles for select to anon, authenticated using (true)",
    );
    expect(migration).toContain(
      "create policy component_bundle_items_public_read on public.component_bundle_items for select to anon, authenticated using (true)",
    );
  });
});
