import { describe, expect, it, vi } from "vitest";
import type { TransactionSql } from "postgres";
import type { MotorSpecifications } from "../../features/catalog/motor-specifications";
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

vi.mock("server-only", () => ({}));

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

  it("inserts a validated motor component without a provider price", async () => {
    const specifications: MotorSpecifications = {
      stator_width_mm: 22,
      stator_height_mm: 7,
      kv: 1950,
      mount_pattern_mm: "16x16",
      propeller_mount_type: "shaft",
      shaft_diameter_mm: 5,
      motor_weight_grams: 32,
      min_battery_cells: 4,
      max_battery_cells: 6,
    };
    const transaction = Object.assign(
      vi.fn(() =>
        Promise.resolve([
          {
            id: "component-motor",
            category_id: "category-motor",
            brand: "T-Motor",
            model: "F60",
            slug: "t-motor-f60",
            description: null,
            image_url: null,
            specifications,
            price_cents: null,
            catalog_status: "active",
            withdrawn_at: null,
          },
        ]),
      ),
      {
        json: vi.fn((value: unknown) => value),
        begin: vi.fn(),
      },
    );
    const { createPostgresMotorPublicationTransactionRepository } =
      await import("./postgres-motor-publication-repository");
    const repository = createPostgresMotorPublicationTransactionRepository({
      transaction: transaction as unknown as TransactionSql,
    });

    const component = await repository.withTransaction((context) =>
      context.createPublicComponent({
        categoryId: "category-motor",
        brand: "T-Motor",
        model: "F60",
        slug: "t-motor-f60",
        description: null,
        imageUrl: null,
        specifications,
        priceCents: null,
        catalogStatus: "active",
        withdrawnAt: null,
        createdAt: new Date("2026-07-19T12:00:00.000Z"),
      }),
    );

    expect(transaction.json).toHaveBeenCalledWith(specifications);
    expect(component.priceCents).toBeNull();
    expect(component.catalogStatus).toBe("active");
    expect(component.withdrawnAt).toBeNull();
  });
});
