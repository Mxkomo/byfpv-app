import { describe, expect, it, vi } from "vitest";
import type { FlightControllerSpecifications } from "../../features/catalog/flight-controller-specifications";
import { evaluateFlightControllerPublicationQuality } from "../flight-controller-publication-quality";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../product-spec-extraction/product-spec-extractor";
import {
  prepareFlightControllerPublicationDraft,
} from "../provider-publication-readiness/flight-controller-publication-draft";
import type {
  ProviderProductPublication,
  ProviderProductPublicationRepository,
} from "../provider-product-publication";
import { publishFlightControllerProviderProduct } from "./flight-controller-publication";
import type {
  FlightControllerPublicationRepository,
  FlightControllerPublicationSource,
  FlightControllerPublicationTransaction,
  PublishFlightControllerProviderProductInput,
} from "./flight-controller-publication-types";

const now = new Date("2026-07-22T10:00:00.000Z");
const specifications: FlightControllerSpecifications = {
  controller_type: "standalone",
  mcu: "F405",
  gyro: "BMI270",
  uart_count: 5,
  motor_output_count: 8,
  min_battery_cells: 3,
  max_battery_cells: 6,
  mount_pattern_mm: "30.5x30.5",
  firmware: "Betaflight",
  has_osd: true,
  blackbox_storage_mb: 16,
  has_barometer: false,
  fc_weight_grams: 8.2,
  battery_connector: null,
};

function source(
  overrides: Partial<FlightControllerPublicationSource> = {},
): FlightControllerPublicationSource {
  return {
    providerProduct: {
      id: "provider-product-fc-1",
      reviewStatus: "approved",
      reviewedCategory: "flight-controller",
      title: "SpeedyBee F405 V4 Flight Controller BMI270",
      imageUrl: null,
      classification: { category: "flight-controller", confidence: "high" },
    },
    extraction: {
      extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
      category: "flight-controller",
      specifications: {
        mcu: { value: "F405", confidence: "high", evidence: "F405" },
        gyro: { value: "BMI270", confidence: "high", evidence: "BMI270" },
        mountingPatternMm: {
          value: { widthMm: 30.5, heightMm: 30.5 },
          confidence: "high",
          evidence: "30.5x30.5",
        },
        inputCellMin: { value: 3, confidence: "high", evidence: "3-6S" },
        inputCellMax: { value: 6, confidence: "high", evidence: "3-6S" },
      },
    },
    ...overrides,
  };
}

function input(
  overrides: Partial<FlightControllerSpecifications> = {},
): PublishFlightControllerProviderProductInput {
  return {
    providerProductId: "provider-product-fc-1",
    overrides: {
      brand: "SpeedyBee",
      model: "F405 V4",
      slug: "speedybee-f405-v4",
      description: null,
      imageUrl: null,
      specifications: { ...specifications, ...overrides },
    },
    acknowledgedQualityWarnings: [],
  };
}

function publicationRepository(): ProviderProductPublicationRepository {
  return {
    getPublicationByProviderProductId: vi.fn(async () => null),
    getPublicationById: vi.fn(async () => null),
    getPublicationHistory: vi.fn(async () => []),
    changePublicationStatus: vi.fn(),
  };
}

function createRepository(
  options: {
    source?: FlightControllerPublicationSource;
    transaction?: Partial<FlightControllerPublicationTransaction>;
    existingPublication?: ProviderProductPublication | null;
    changed?: boolean;
  } = {},
) {
  const order: string[] = [];
  const inserts: Array<{
    specifications: FlightControllerSpecifications;
    priceCents: null;
  }> = [];
  const transaction: FlightControllerPublicationTransaction = {
    publicationRepository: publicationRepository(),
    async lockProviderProductForPublication() {
      order.push("lock");
      return true;
    },
    async getFlightControllerPublicationSource() {
      order.push("source");
      return options.source ?? source();
    },
    async getPublicationByProviderProductId() {
      order.push("publication");
      return options.existingPublication ?? null;
    },
    async getPublicCategoryBySlug() {
      order.push("category");
      return { id: "category-fc", slug: "flight-controller" };
    },
    async findPublicComponentSlugConflict() {
      order.push("slug");
      return null;
    },
    async createPublicComponent(value) {
      order.push("component");
      inserts.push({
        specifications: value.specifications,
        priceCents: value.priceCents,
      });
      return {
        id: "component-fc-1",
        categoryId: value.categoryId,
        brand: value.brand,
        model: value.model,
        slug: value.slug,
        description: value.description,
        imageUrl: value.imageUrl,
        specifications: value.specifications,
        priceCents: null,
        catalogStatus: "active",
        withdrawnAt: null,
      };
    },
    async publishProviderProduct(value) {
      order.push("publish");
      return {
        providerProductId: value.providerProductId,
        publicationId: "publication-fc-1",
        previousStatus: "unpublished",
        currentStatus: "published",
        previousPublicComponentId: null,
        currentPublicComponentId: value.publicComponentId,
        changed: options.changed ?? true,
        eventId: "event-fc-1",
      };
    },
    ...options.transaction,
  };
  const repository: FlightControllerPublicationRepository = {
    withTransaction: vi.fn(async (operation) => operation(transaction)),
  };
  return { repository, transaction, order, inserts };
}

function currentAcknowledgement(
  publicationSource: FlightControllerPublicationSource,
  publicationInput: PublishFlightControllerProviderProductInput,
) {
  if (publicationSource.extraction?.category !== "flight-controller") {
    throw new Error("Expected flight-controller extraction");
  }
  const draft = prepareFlightControllerPublicationDraft({
    providerProduct: {
      providerProductId: publicationSource.providerProduct.id,
      reviewStatus: publicationSource.providerProduct.reviewStatus,
      reviewedCategory: publicationSource.providerProduct.reviewedCategory,
      title: publicationSource.providerProduct.title,
      imageUrl: publicationSource.providerProduct.imageUrl,
      classification: publicationSource.providerProduct.classification,
    },
    extraction: publicationSource.extraction,
    overrides: publicationInput.overrides,
  });
  const quality = evaluateFlightControllerPublicationQuality({
    providerTitle: publicationSource.providerProduct.title,
    classification: publicationSource.providerProduct.classification,
    draft,
    extraction: publicationSource.extraction,
  });
  const warning = quality.warnings[0];
  if (!warning) throw new Error("Expected quality warning");
  return { code: warning.code, fingerprint: warning.fingerprint };
}

describe("flight controller provider product publication", () => {
  it("publishes exactly 13 canonical specifications and a server slug", async () => {
    const harness = createRepository();

    await expect(
      publishFlightControllerProviderProduct({
        repository: harness.repository,
        input: input(),
        clock: { now: () => now },
      }),
    ).resolves.toEqual({
      providerProductId: "provider-product-fc-1",
      publicComponentId: "component-fc-1",
      publicationId: "publication-fc-1",
      category: "flight-controller",
      slug: "speedybee-f405-v4",
      publicationStatus: "published",
      componentCatalogStatus: "active",
      acknowledgedWarningCodes: [],
      changed: true,
    });
    expect(harness.inserts).toEqual([
      { specifications, priceCents: null },
    ]);
    expect(Object.keys(harness.inserts[0]?.specifications ?? {})).toHaveLength(14);
    expect(harness.order).toEqual([
      "lock",
      "source",
      "publication",
      "category",
      "slug",
      "component",
      "publish",
    ]);
  });

  it("preserves booleans, integers, numbers, and no draft provenance", async () => {
    const harness = createRepository();
    await publishFlightControllerProviderProduct({
      repository: harness.repository,
      input: input(),
    });
    const persisted = harness.inserts[0]?.specifications;

    expect(persisted).toEqual(specifications);
    expect(typeof persisted?.has_osd).toBe("boolean");
    expect(Number.isInteger(persisted?.uart_count)).toBe(true);
    expect(typeof persisted?.fc_weight_grams).toBe("number");
    expect(JSON.stringify(harness.inserts)).not.toMatch(
      /confidence|evidence|provenance|market|offer/i,
    );
  });

  it("applies confirmed overrides before persistence", async () => {
    const baseSource = source();
    if (baseSource.extraction?.category !== "flight-controller") {
      throw new Error("Expected flight-controller extraction");
    }
    const publicationSource = source({
      extraction: {
        extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
        category: "flight-controller",
        specifications: {
          ...baseSource.extraction.specifications,
          mcu: { value: "H743", confidence: "high", evidence: "H743" },
        },
      },
    });
    const harness = createRepository({ source: publicationSource });

    await publishFlightControllerProviderProduct({
      repository: harness.repository,
      input: input({ mcu: "H743" }),
    });
    expect(harness.inserts[0]?.specifications.mcu).toBe("H743");
  });

  it("rejects incomplete and invalid canonical specifications", async () => {
    const incomplete = input();
    delete incomplete.overrides.specifications?.firmware;
    await expect(
      publishFlightControllerProviderProduct({
        repository: createRepository().repository,
        input: incomplete,
      }),
    ).rejects.toMatchObject({ code: "draft-not-ready" });
    await expect(
      publishFlightControllerProviderProduct({
        repository: createRepository().repository,
        input: input({ min_battery_cells: 6, max_battery_cells: 4 }),
      }),
    ).rejects.toMatchObject({ code: "draft-not-ready" });
  });

  it("rejects quality blockers", async () => {
    const blockedSource = source({
      providerProduct: {
        ...source().providerProduct,
        classification: { category: "esc", confidence: "high" },
      },
    });
    await expect(
      publishFlightControllerProviderProduct({
        repository: createRepository({ source: blockedSource }).repository,
        input: input(),
      }),
    ).rejects.toMatchObject({ code: "quality-blocked" });
  });

  it("requires exact warning acknowledgements and rejects stale ones", async () => {
    const warningSource = source({
      providerProduct: {
        ...source().providerProduct,
        title: "Generic electronics board",
      },
    });
    const publicationInput = input();
    const acknowledgement = currentAcknowledgement(warningSource, publicationInput);

    await expect(
      publishFlightControllerProviderProduct({
        repository: createRepository({ source: warningSource }).repository,
        input: publicationInput,
      }),
    ).rejects.toMatchObject({ code: "quality-warning-unacknowledged" });
    await expect(
      publishFlightControllerProviderProduct({
        repository: createRepository({ source: warningSource }).repository,
        input: {
          ...publicationInput,
          acknowledgedQualityWarnings: [
            { ...acknowledgement, fingerprint: `${acknowledgement.fingerprint}-old` },
          ],
        },
      }),
    ).rejects.toMatchObject({ code: "stale-quality-acknowledgement" });
    await expect(
      publishFlightControllerProviderProduct({
        repository: createRepository({ source: warningSource }).repository,
        input: {
          ...publicationInput,
          acknowledgedQualityWarnings: [acknowledgement],
        },
      }),
    ).resolves.toMatchObject({
      acknowledgedWarningCodes: [acknowledgement.code],
    });
  });

  it("propagates slug and existing-publication conflicts from the foundation", async () => {
    const slugConflict = createRepository({
      transaction: {
        async findPublicComponentSlugConflict() {
          return { id: "other-component", slug: "speedybee-f405-v4" };
        },
      },
    });
    await expect(
      publishFlightControllerProviderProduct({
        repository: slugConflict.repository,
        input: input(),
      }),
    ).rejects.toMatchObject({ code: "slug-conflict" });

    const existingPublication: ProviderProductPublication = {
      id: "publication-existing",
      providerProductId: "provider-product-fc-1",
      publicComponentId: null,
      publicationStatus: "published",
      createdAt: now,
      updatedAt: now,
      publishedAt: now,
      withdrawnAt: null,
    };
    await expect(
      publishFlightControllerProviderProduct({
        repository: createRepository({ existingPublication }).repository,
        input: input(),
      }),
    ).rejects.toMatchObject({ code: "publication-already-published" });
  });

  it("maps transaction failures safely without partial work", async () => {
    const repository: FlightControllerPublicationRepository = {
      async withTransaction() {
        throw new Error("DATABASE_URL postgres://secret transaction rollback");
      },
    };
    await expect(
      publishFlightControllerProviderProduct({ repository, input: input() }),
    ).rejects.toMatchObject({
      code: "repository-error",
      message: "Publication du contrôleur de vol impossible.",
    });
  });

  it("returns the common changed flag without special idempotence", async () => {
    await expect(
      publishFlightControllerProviderProduct({
        repository: createRepository({ changed: false }).repository,
        input: input(),
      }),
    ).resolves.toMatchObject({ changed: false, category: "flight-controller" });
  });
});
