import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const migrationPath = path.join(
  process.cwd(),
  "supabase/migrations/20260726210000_complete_review_v1_traceability.sql",
);
const migration = fs.readFileSync(migrationPath, "utf8");
const normalized = migration.replace(/\s+/g, " ").toLowerCase();

describe("published structured source event traceability migration", () => {
  it("adds a nullable, indexed immutable-event reference without backfill", () => {
    expect(normalized).toContain(
      "add column structured_spec_source_event_id uuid",
    );
    expect(normalized).toContain(
      "foreign key (structured_spec_source_event_id, provider_product_id) references private.provider_product_structured_spec_source_events( id, provider_product_id ) on delete restrict",
    );
    expect(normalized).toContain(
      "create index provider_product_publications_structured_source_event_idx",
    );
    expect(normalized).not.toContain(
      "structured_spec_source_event_id uuid not null",
    );
    expect(normalized).not.toMatch(
      /update private\.provider_product_publications/,
    );
  });

  it("makes fc-esc-stack a valid reviewed category for state and history", () => {
    expect(
      normalized.match(/'fc-esc-stack'/g),
    ).toHaveLength(3);
    expect(normalized).toContain(
      "provider_products_reviewed_category_check",
    );
    expect(normalized).toContain(
      "provider_product_review_events_previous_reviewed_category_check",
    );
    expect(normalized).toContain(
      "provider_product_review_events_next_reviewed_category_check",
    );
  });
});
