import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../product-spec-extraction/product-spec-extractor";
import {
  MotorPublicationError,
  toSafeMotorPublicationRepositoryError,
} from "./motor-publication-errors";
import {
  isMotorPublicationComponentsSlugUniqueViolation,
  toMotorPublicationSourceFromPostgresRow,
  type MotorPublicationSourceRow,
} from "./postgres-motor-publication-mappers";

const repositorySource = readFileSync(
  new URL("./postgres-motor-publication-repository.ts", import.meta.url),
  "utf8",
);

function validSourceRow(
  overrides: Partial<MotorPublicationSourceRow> = {},
): MotorPublicationSourceRow {
  return {
    id: "provider-product-1",
    review_status: "approved",
    reviewed_category: "motor",
    title: "T-Motor F60 Pro V 2207 1950KV brushless motor",
    image_url: "https://example.test/motor.jpg",
    classification_category: "motor",
    classification_confidence: "high",
    extraction_extractor_version: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
    extraction_category: "motor",
    extraction_specs: {
      kv: { value: 1950, confidence: "high", evidence: "1950KV" },
      statorDiameterMm: { value: 22, confidence: "high", evidence: "2207" },
      statorHeightMm: { value: 7, confidence: "high", evidence: "2207" },
    },
    ...overrides,
  };
}

describe("postgres motor publication repository", () => {
  it("maps a valid PostgreSQL source row with classification and motor extraction", () => {
    const source = toMotorPublicationSourceFromPostgresRow(validSourceRow());

    expect(source.providerProduct).toEqual({
      id: "provider-product-1",
      reviewStatus: "approved",
      reviewedCategory: "motor",
      title: "T-Motor F60 Pro V 2207 1950KV brushless motor",
      imageUrl: "https://example.test/motor.jpg",
      classification: { category: "motor", confidence: "high" },
    });
    expect(source.extraction).toEqual({
      extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
      category: "motor",
      specifications: {
        kv: { value: 1950, confidence: "high", evidence: "1950KV" },
        statorDiameterMm: {
          value: 22,
          confidence: "high",
          evidence: "2207",
        },
        statorHeightMm: { value: 7, confidence: "high", evidence: "2207" },
      },
    });
  });

  it("rejects incoherent PostgreSQL rows and wraps unexpected repository errors safely", () => {
    expect(() =>
      toMotorPublicationSourceFromPostgresRow(
        validSourceRow({ classification_confidence: null }),
      ),
    ).toThrowError(new MotorPublicationError(
      "invalid-database-data",
      "Classification PostgreSQL de publication moteur incomplète.",
    ));
    expect(() =>
      toMotorPublicationSourceFromPostgresRow(
        validSourceRow({ extraction_specs: null }),
      ),
    ).toThrowError(new MotorPublicationError(
      "invalid-database-data",
      "Extraction PostgreSQL de publication moteur incomplète.",
    ));

    const safeError = toSafeMotorPublicationRepositoryError(
      new Error("postgres://user:secret@remote.example/db SQL failed"),
      "Lecture impossible.",
    );

    expect(safeError).toBeInstanceOf(MotorPublicationError);
    expect(safeError.code).toBe("repository-error");
    expect(safeError.message).toBe("Lecture impossible.");
    expect(safeError.message).not.toContain("postgres://");
    expect(safeError.message).not.toContain("remote.example");
  });

  it("detects only the components slug unique violation as slug-conflict", () => {
    expect(
      isMotorPublicationComponentsSlugUniqueViolation({
        code: "23505",
        constraint: "components_slug_key",
      }),
    ).toBe(true);
    expect(
      isMotorPublicationComponentsSlugUniqueViolation({
        code: "23505",
        constraint: "provider_products_provider_external_product_id_key",
      }),
    ).toBe(false);
    expect(
      isMotorPublicationComponentsSlugUniqueViolation({
        code: "23505",
      }),
    ).toBe(false);
    expect(isMotorPublicationComponentsSlugUniqueViolation(new Error("23505"))).toBe(
      false,
    );
  });

  it("keeps the motor component insertion parameterized without provider prices", () => {
    expect(repositorySource).toContain("insert into public.components");
    expect(repositorySource).toContain("${input.categoryId}");
    expect(repositorySource).toContain("${input.slug}");
    expect(repositorySource).toContain(
      "${transaction.json(input.specifications as JSONValue)}",
    );
    expect(repositorySource).toContain("${input.priceCents}");
    expect(repositorySource).toContain("catalog_status");
    expect(repositorySource).not.toContain("price_amount");
    expect(repositorySource).not.toContain("price_currency");
  });
});
