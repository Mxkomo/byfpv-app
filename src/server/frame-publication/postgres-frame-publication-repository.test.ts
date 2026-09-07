import { describe, expect, it, vi } from "vitest";
import type { TransactionSql } from "postgres";
import type { FrameSpecifications } from "../../features/catalog/frame-specifications";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../product-spec-extraction/product-spec-extractor";
import { FramePublicationError } from "./frame-publication-errors";
import {
  isFramePublicationComponentsSlugUniqueViolation,
  toFramePublicationComponentFromPostgresRow,
  toFramePublicationSourceFromPostgresRow,
  type FramePublicationComponentRow,
  type FramePublicationSourceRow,
} from "./postgres-frame-publication-mappers";

const mockVirtualModule = vi.mock as unknown as (
  moduleName: string,
  factory: () => unknown,
  options: { virtual: true },
) => void;

mockVirtualModule("server-only", () => ({}), { virtual: true });

const specifications: FrameSpecifications = {
  wheelbase_mm: 225,
  max_prop_size_inches: 5,
  motor_mount_patterns_mm: ["16x16", "19x19"],
  stack_mount_patterns_mm: ["20x20", "30.5x30.5"],
  camera_widths_mm: [19, 20],
  frame_weight_grams: 118,
  frame_format: "freestyle-x",
  digital_vtx_mount_patterns_mm: null,
};

function validSourceRow(
  overrides: Partial<FramePublicationSourceRow> = {},
): FramePublicationSourceRow {
  return {
    id: "provider-product-1",
    review_status: "approved",
    reviewed_category: "frame",
    title: "ByFPV 5 inch 225mm Wheelbase FPV Frame Kit",
    image_url: "https://example.test/frame.jpg",
    classification_category: "frame",
    classification_confidence: "high",
    extraction_extractor_version: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
    extraction_category: "frame",
    extraction_specs: {
      supportedPropSizeIn: {
        value: 5,
        confidence: "high",
        evidence: "5 inch",
      },
      wheelbaseMm: {
        value: 225,
        confidence: "high",
        evidence: "225mm wheelbase",
      },
    },
    ...overrides,
  };
}

function validComponentRow(
  overrides: Partial<FramePublicationComponentRow> = {},
): FramePublicationComponentRow {
  return {
    id: "component-1",
    category_id: "category-frame",
    brand: "ByFPV",
    model: "F225",
    slug: "byfpv-f225-frame",
    description: null,
    image_url: null,
    specifications,
    price_cents: null,
    catalog_status: "active",
    withdrawn_at: null,
    ...overrides,
  };
}

describe("postgres frame publication repository", () => {
  it("maps valid source and component rows with exact frame specifications", () => {
    const source = toFramePublicationSourceFromPostgresRow(validSourceRow());
    const component = toFramePublicationComponentFromPostgresRow(
      validComponentRow(),
    );

    expect(source).toEqual({
      providerProduct: {
        id: "provider-product-1",
        reviewStatus: "approved",
        reviewedCategory: "frame",
        title: "ByFPV 5 inch 225mm Wheelbase FPV Frame Kit",
        imageUrl: "https://example.test/frame.jpg",
        classification: { category: "frame", confidence: "high" },
      },
      extraction: {
        extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
        category: "frame",
        specifications: {
          supportedPropSizeIn: {
            value: 5,
            confidence: "high",
            evidence: "5 inch",
          },
          wheelbaseMm: {
            value: 225,
            confidence: "high",
            evidence: "225mm wheelbase",
          },
        },
      },
    });
    expect(component.specifications).toEqual(specifications);
    expect(component.priceCents).toBeNull();
    expect(component.catalogStatus).toBe("active");
    expect(component.withdrawnAt).toBeNull();
  });

  it("rejects incoherent PostgreSQL source and component rows safely", () => {
    expect(() =>
      toFramePublicationSourceFromPostgresRow(
        validSourceRow({ classification_confidence: null }),
      ),
    ).toThrowError(
      expect.objectContaining({
        code: "invalid-database-data",
      }),
    );
    expect(() =>
      toFramePublicationSourceFromPostgresRow(
        validSourceRow({ extraction_specs: null }),
      ),
    ).toThrowError(
      expect.objectContaining({
        code: "invalid-database-data",
      }),
    );
    expect(() =>
      toFramePublicationComponentFromPostgresRow(
        validComponentRow({ price_cents: 12999 }),
      ),
    ).toThrowError(
      expect.objectContaining({
        code: "invalid-database-data",
      }),
    );
    expect(() =>
      toFramePublicationComponentFromPostgresRow(
        validComponentRow({
          specifications: { ...specifications, extra: true },
        }),
      ),
    ).toThrowError(
      expect.objectContaining({
        code: "invalid-database-data",
      }),
    );
  });

  it("maps only the components slug unique race to slug-conflict", async () => {
    expect(
      isFramePublicationComponentsSlugUniqueViolation({
        code: "23505",
        constraint: "components_slug_key",
      }),
    ).toBe(true);
    expect(
      isFramePublicationComponentsSlugUniqueViolation({
        code: "23505",
        constraint: "provider_products_provider_external_product_id_key",
      }),
    ).toBe(false);

    const { createPostgresFramePublicationTransactionRepository } =
      await import("./postgres-frame-publication-repository");
    const transaction = Object.assign(
      vi.fn(() =>
        Promise.reject({
          code: "23505",
          constraint: "components_slug_key",
        }),
      ),
      { json: vi.fn((value: unknown) => value), begin: vi.fn() },
    );
    const repository = createPostgresFramePublicationTransactionRepository({
      transaction: transaction as unknown as TransactionSql,
    });

    await expect(
      repository.withTransaction((context) =>
        context.createPublicComponent({
          categoryId: "category-frame",
          brand: "ByFPV",
          model: "F225",
          slug: "byfpv-f225-frame",
          description: null,
          imageUrl: null,
          specifications,
          priceCents: null,
          catalogStatus: "active",
          withdrawnAt: null,
          createdAt: new Date("2026-07-19T12:00:00.000Z"),
        }),
      ),
    ).rejects.toMatchObject({
      code: "slug-conflict",
      message: "Un composant public utilise déjà ce slug.",
    });
    expect(transaction.begin).not.toHaveBeenCalled();
  });

  it("uses real transaction-bound and autonomous factories with fake SQL only", async () => {
    const {
      createPostgresFramePublicationRepository,
      createPostgresFramePublicationTransactionRepository,
    } = await import("./postgres-frame-publication-repository");
    const transaction = Object.assign(vi.fn(), {
      json: vi.fn((value: unknown) => value),
      begin: vi.fn(),
    });
    const transactionBound =
      createPostgresFramePublicationTransactionRepository({
        transaction: transaction as unknown as TransactionSql,
      });

    await expect(
      transactionBound.withTransaction(async (context) => {
        expect(context).toHaveProperty("getFramePublicationSource");
        expect(context).toHaveProperty("createPublicComponent");
        return "transaction-bound-ok";
      }),
    ).resolves.toBe("transaction-bound-ok");
    expect(transaction).not.toHaveBeenCalled();
    expect(transaction.begin).not.toHaveBeenCalled();

    const rawFailure =
      "postgres://user:secret@remote.example/db SQL failed on remote.example";
    await expect(
      transactionBound.withTransaction(async () => {
        throw new Error(rawFailure);
      }),
    ).rejects.toMatchObject({
      code: "repository-error",
      message: "Transaction de publication frame impossible.",
    });
    await expect(
      transactionBound.withTransaction(async () => {
        throw new Error(rawFailure);
      }),
    ).rejects.not.toThrow(/postgres:\/\/|secret|SQL|remote\.example/);

    const trusted = new FramePublicationError(
      "slug-conflict",
      "Conflit de slug frame sûr.",
    );
    await expect(
      transactionBound.withTransaction(async () => {
        throw trusted;
      }),
    ).rejects.toBe(trusted);

    const autonomousTransaction = Object.assign(vi.fn(), {
      json: vi.fn((value: unknown) => value),
    });
    const sql = {
      begin: vi.fn(async (operation: (tx: unknown) => Promise<unknown>) =>
        operation(autonomousTransaction),
      ),
    };
    const autonomous = createPostgresFramePublicationRepository({
      config: { databaseUrl: "postgres://local-test/not-contacted" },
      sql: sql as never,
    });

    await expect(
      autonomous.withTransaction(async (context) => {
        expect(context).toHaveProperty("lockProviderProductForPublication");
        return "autonomous-ok";
      }),
    ).resolves.toBe("autonomous-ok");
    expect(sql.begin).toHaveBeenCalledTimes(1);
    expect(autonomousTransaction).not.toHaveBeenCalled();
  });
});
