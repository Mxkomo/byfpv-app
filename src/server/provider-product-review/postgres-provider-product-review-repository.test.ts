import { describe, expect, it, vi } from "vitest";
import type { Sql } from "postgres";

vi.mock("server-only", () => ({}));

import { createPostgresProviderProductReviewRepository } from "./postgres-provider-product-review-repository";

function createQueryCapture() {
  const queries: string[] = [];
  const sql = Object.assign(
    vi.fn(async (strings: TemplateStringsArray) => {
      queries.push(strings.join("?").replace(/\s+/g, " ").trim());
      return [];
    }),
    { begin: vi.fn() },
  ) as unknown as Sql;

  return { sql, queries };
}

describe("PostgreSQL provider product Review canonical source", () => {
  it("charge exclusivement l’extraction courante de la source structurée", async () => {
    const capture = createQueryCapture();
    const repository = createPostgresProviderProductReviewRepository({
      config: { databaseUrl: "postgresql://localhost/byfpv-test" },
      sql: capture.sql,
    });

    await repository.getReviewQueue({
      status: null,
      limit: 20,
      specExtractorVersion: "spec-rules-v3",
      marketCountryCode: "FR",
    });

    const sourceQuery = capture.queries.find((query) =>
      query.includes("from private.provider_products product"),
    );

    expect(sourceQuery).toBeDefined();
    expect(sourceQuery).toContain(
      "extraction.id = structured_source.current_extraction_id",
    );
    expect(sourceQuery).toContain(
      "extraction.category = structured_source.category",
    );
    expect(sourceQuery).toContain(
      "extraction.extraction_origin = 'structured-source'",
    );
    expect(sourceQuery).not.toContain(
      "order by spec.extracted_at desc",
    );
    expect(sourceQuery).not.toContain("snapshot.raw_payload as specs");
  });

  it("ne charge pas une extraction automatique arbitraire pour une fiche", async () => {
    const capture = createQueryCapture();
    const repository = createPostgresProviderProductReviewRepository({
      config: { databaseUrl: "postgresql://localhost/byfpv-test" },
      sql: capture.sql,
    });

    await expect(
      repository.getReviewProduct({
        providerProductId: "product-1",
        specExtractorVersion: "spec-rules-v3",
        marketCountryCode: "FR",
      }),
    ).resolves.toBeNull();

    expect(capture.queries[0]).toContain(
      "extraction.id = structured_source.current_extraction_id",
    );
    expect(capture.queries[0]).toContain(
      "extraction.extraction_origin = 'structured-source'",
    );
  });
});
