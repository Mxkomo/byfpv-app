import { describe, expect, it, vi } from "vitest";
import type { EscSpecifications } from "../../features/catalog/esc-specifications";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../product-spec-extraction/product-spec-extractor";
import type {
  ProviderProductPublication,
  ProviderProductPublicationRepository,
} from "../provider-product-publication";
import { publishEscProviderProduct } from "./esc-publication";
import type {
  EscPublicationRepository,
  EscPublicationSource,
  EscPublicationTransaction,
  PublishEscProviderProductInput,
} from "./esc-publication-types";

const now = new Date("2026-07-21T10:00:00.000Z");
const specifications: EscSpecifications = {
  esc_type: "4in1",
  motor_output_count: 4,
  continuous_current_amps: 60,
  burst_current_amps: 80,
  min_battery_cells: 3,
  max_battery_cells: 6,
  mount_pattern_mm: "30.5x30.5",
  firmware: "BLHeli_32",
  power_connector_type: "XT60",
  esc_weight_grams: 17.5,
};

function source(): EscPublicationSource {
  return {
    providerProduct: {
      id: "provider-product-esc-1",
      reviewStatus: "approved",
      reviewedCategory: "esc",
      title: "Hobbywing XRotor 60A 4-in-1 ESC",
      imageUrl: null,
      classification: { category: "esc", confidence: "high" },
    },
    extraction: {
      extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
      category: "esc",
      specifications: {
        architecture: { value: "4in1", confidence: "high", evidence: "4-in-1" },
        continuousCurrentA: { value: 60, confidence: "high", evidence: "60A" },
        burstCurrentA: { value: 80, confidence: "high", evidence: "80A burst" },
        inputCellMin: { value: 3, confidence: "high", evidence: "3-6S" },
        inputCellMax: { value: 6, confidence: "high", evidence: "3-6S" },
      },
    },
  };
}

function input(
  specificationOverrides: Partial<EscSpecifications> = {},
): PublishEscProviderProductInput {
  return {
    providerProductId: "provider-product-esc-1",
    overrides: {
      brand: "Hobbywing",
      model: "XRotor 60A 4-in-1",
      slug: "hobbywing-xrotor-60a-4in1",
      description: null,
      imageUrl: null,
      specifications: { ...specifications, ...specificationOverrides },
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
  overrides: Partial<EscPublicationTransaction> = {},
  existingPublication: ProviderProductPublication | null = null,
) {
  const order: string[] = [];
  const createdSpecifications: EscSpecifications[] = [];
  const transaction: EscPublicationTransaction = {
    publicationRepository: publicationRepository(),
    async lockProviderProductForPublication() { order.push("lock"); return true; },
    async getEscPublicationSource() { order.push("source"); return source(); },
    async getPublicationByProviderProductId() { order.push("publication"); return existingPublication; },
    async getPublicCategoryBySlug() { order.push("category"); return { id: "category-esc", slug: "esc" }; },
    async findPublicComponentSlugConflict() { order.push("slug"); return null; },
    async createPublicComponent(value) {
      order.push("component");
      createdSpecifications.push(value.specifications);
      return {
        id: "component-esc-1", categoryId: value.categoryId,
        brand: value.brand, model: value.model, slug: value.slug,
        description: value.description, imageUrl: value.imageUrl,
        specifications: value.specifications, priceCents: null,
        catalogStatus: "active", withdrawnAt: null,
      };
    },
    async publishProviderProduct(value) {
      order.push("publish");
      return {
        providerProductId: value.providerProductId,
        publicationId: "publication-esc-1",
        previousStatus: "unpublished",
        currentStatus: "published",
        previousPublicComponentId: null,
        currentPublicComponentId: value.publicComponentId,
        changed: true,
        eventId: "event-esc-1",
      };
    },
    ...overrides,
  };
  const repository: EscPublicationRepository = {
    withTransaction: vi.fn(async (operation) => operation(transaction)),
  };
  return { repository, transaction, order, createdSpecifications };
}

describe("esc provider product publication", () => {
  it("publishes the exact ten canonical specifications with a server result", async () => {
    const harness = createRepository();
    await expect(
      publishEscProviderProduct({
        repository: harness.repository,
        input: input(),
        clock: { now: () => now },
      }),
    ).resolves.toEqual({
      providerProductId: "provider-product-esc-1",
      publicComponentId: "component-esc-1",
      publicationId: "publication-esc-1",
      category: "esc",
      slug: "hobbywing-xrotor-60a-4in1",
      publicationStatus: "published",
      componentCatalogStatus: "active",
      acknowledgedWarningCodes: [],
      changed: true,
    });
    expect(harness.createdSpecifications).toEqual([specifications]);
    expect(Object.keys(harness.createdSpecifications[0] ?? {})).toHaveLength(10);
    expect(harness.order).toEqual([
      "lock", "source", "publication", "category", "slug", "component", "publish",
    ]);
  });

  it.each([
    [{ burst_current_amps: 50 }, "draft-not-ready"],
    [{ max_battery_cells: 2 }, "draft-not-ready"],
    [{ motor_output_count: 4.5 }, "draft-not-ready"],
  ])("validates ESC relationships and integers", async (overrides, code) => {
    await expect(
      publishEscProviderProduct({ repository: createRepository().repository, input: input(overrides) }),
    ).rejects.toMatchObject({ code });
  });

  it("propagates slug and publication conflicts from the common foundation", async () => {
    const slugConflict = createRepository({
      async findPublicComponentSlugConflict() {
        return { id: "other-component", slug: "hobbywing-xrotor-60a-4in1" };
      },
    });
    await expect(
      publishEscProviderProduct({ repository: slugConflict.repository, input: input() }),
    ).rejects.toMatchObject({ code: "slug-conflict" });

    const existing: ProviderProductPublication = {
      id: "publication-existing",
      providerProductId: "provider-product-esc-1",
      publicComponentId: null,
      publicationStatus: "published",
      createdAt: now, updatedAt: now, publishedAt: now, withdrawnAt: null,
    };
    await expect(
      publishEscProviderProduct({
        repository: createRepository({}, existing).repository,
        input: input(),
      }),
    ).rejects.toMatchObject({ code: "publication-already-published" });
  });

  it("propagates transaction failures without partial domain work", async () => {
    const failure = new Error("transaction rollback sentinel");
    const repository: EscPublicationRepository = {
      async withTransaction() { throw failure; },
    };
    await expect(
      publishEscProviderProduct({ repository, input: input() }),
    ).rejects.toMatchObject({ code: "repository-error" });
  });
});
