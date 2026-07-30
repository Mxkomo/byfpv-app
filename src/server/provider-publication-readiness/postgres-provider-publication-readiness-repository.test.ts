import { describe, expect, it, vi } from "vitest";


vi.mock(
  "server-only",
  () => ({}),
  // @ts-expect-error Vitest accepte les modules virtuels à l’exécution.
  { virtual: true },
);
import { createPostgresProviderPublicationReadinessRepository } from "./postgres-provider-publication-readiness-repository";

describe("PostgresProviderPublicationReadinessRepository", () => {
  it("accepts the complete structured Propeller extraction", async () => {
    const specifications = {
      diameterIn: {
        value: 5.1,
        confidence: "high",
        evidence: "Structured source",
      },
      pitchIn: {
        value: 4.66,
        confidence: "high",
        evidence: "Structured source",
      },
      bladeCount: {
        value: 3,
        confidence: "high",
        evidence: "Structured source",
      },
      shaftHoleMm: {
        value: 5,
        confidence: "high",
        evidence: "Structured source",
      },
      hubThicknessMm: {
        value: 6.2,
        confidence: "high",
        evidence: "Structured source",
      },
      propellerWeightGrams: {
        value: 4.4,
        confidence: "high",
        evidence: "Structured source",
      },
      material: {
        value: "polycarbonate",
        confidence: "high",
        evidence: "Structured source",
      },
      mountType: {
        value: "M5",
        confidence: "high",
        evidence: "Structured source",
      },
    } as const;

    const sql = vi.fn(async () => [
      {
        id: "provider-product-1",
        review_status: "approved",
        reviewed_category: "propeller",
        title: "Gemfan Hurricane 51466",
        image_url: null,
        extraction_extractor_version: "spec-rules-v3",
        extraction_category: "propeller",
        extraction_specs: specifications,
      },
    ]);

    const repository =
      createPostgresProviderPublicationReadinessRepository({
        config: {
          databaseUrl: "postgresql://localhost/byfpv-test",
        },
        sql: sql as never,
      });

    const source = await repository.getPropellerReadinessSource({
      providerProductId: "provider-product-1",
      extractorVersion: "spec-rules-v3",
    });

    expect(sql).toHaveBeenCalledOnce();
    expect(source?.extraction?.category).toBe("propeller");

    if (!source?.extraction || source.extraction.category !== "propeller") {
      throw new Error("Expected a Propeller extraction.");
    }

    expect(source.extraction.specifications).toEqual(specifications);
  });
});
