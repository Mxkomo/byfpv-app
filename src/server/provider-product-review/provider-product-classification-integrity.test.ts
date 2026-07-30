import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const migration = readFileSync(
  "supabase/migrations/20260726190000_enforce_provider_product_classification_pair.sql",
  "utf8",
).replace(/\s+/g, " ");

describe("provider product classification SQL integrity", () => {
  it("clears both values for every historical one-sided classification", () => {
    expect(migration).toContain(
      "classification_category = null, classification_confidence = null",
    );
    expect(migration).toContain(
      "(classification_category is null) <> (classification_confidence is null)",
    );
  });

  it("enforces category and confidence presence as a named pair", () => {
    expect(migration).toContain(
      "constraint provider_products_classification_category_confidence_pair_check",
    );
    expect(migration).toContain(
      "(classification_category is null) = (classification_confidence is null)",
    );
  });
});
