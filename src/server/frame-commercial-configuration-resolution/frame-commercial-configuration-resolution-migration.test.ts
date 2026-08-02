import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const migration = readFileSync(
  "supabase/migrations/20260802174107_add_frame_commercial_configuration_resolutions.sql",
  "utf8",
).replace(/\s+/g, " ");

describe("Frame commercial configuration resolution migration", () => {
  it("creates private current and append-only event tables", () => {
    expect(migration).toContain(
      "create table private.provider_product_frame_configuration_resolutions",
    );
    expect(migration).toContain(
      "create table private.provider_product_frame_configuration_resolution_events",
    );
    expect(migration).toContain("unique (provider_product_id, revision)");
    expect(migration).toContain(
      "before update or delete on private.provider_product_frame_configuration_resolution_events",
    );
  });

  it("links current and historical structured sources without backfill", () => {
    expect(migration).toContain(
      "add column frame_configuration_resolution_event_id uuid null",
    );
    expect(migration).toContain(
      "references private.provider_product_frame_configuration_resolution_events",
    );
    expect(migration).not.toMatch(
      /update private\.provider_product_structured_spec_sources/i,
    );
    expect(migration).not.toMatch(
      /update private\.provider_product_structured_spec_source_events/i,
    );
  });

  it("keeps both tables private with RLS and revoked client roles", () => {
    expect(migration).toContain(
      "alter table private.provider_product_frame_configuration_resolutions enable row level security",
    );
    expect(migration).toContain(
      "alter table private.provider_product_frame_configuration_resolution_events enable row level security",
    );
    expect(migration).toContain("from public, anon, authenticated");
  });
});
