import { describe, expect, it, vi } from "vitest";
import type { BatterySpecifications } from "../../features/catalog/battery-specifications";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../product-spec-extraction/product-spec-extractor";
import type {
  ProviderProductPublication,
  ProviderProductPublicationRepository,
} from "../provider-product-publication";
import type {
  BatteryPublicationDraftOverrides,
} from "../provider-publication-readiness/battery-publication-draft";
import { publishBatteryProviderProduct } from "./battery-publication";
import type {
  BatteryPublicationRepository,
  BatteryPublicationSource,
  BatteryPublicationTransaction,
  PublishBatteryProviderProductInput,
} from "./battery-publication-types";

const CLOCK_NOW = new Date("2026-07-20T12:00:00.000Z");

function specifications(
  overrides: Partial<BatterySpecifications> = {},
): BatterySpecifications {
  return {
    chemistry: "LiPo",
    cell_count: 6,
    capacity_mah: 1300,
    continuous_discharge_c: 120,
    burst_discharge_c: 240,
    connector_type: "XT60",
    battery_weight_grams: 198,
    ...overrides,
  };
}

function publication(
  overrides: Partial<ProviderProductPublication> = {},
): ProviderProductPublication {
  return {
    id: "publication-1",
    providerProductId: "provider-product-battery-1",
    publicComponentId: null,
    publicationStatus: "unpublished",
    createdAt: CLOCK_NOW,
    updatedAt: CLOCK_NOW,
    publishedAt: null,
    withdrawnAt: null,
    ...overrides,
  };
}

function source(
  overrides: Partial<BatteryPublicationSource["providerProduct"]> = {},
): BatteryPublicationSource {
  return {
    providerProduct: {
      id: "provider-product-battery-1",
      reviewStatus: "approved",
      reviewedCategory: "battery",
      title: "Tattu R-Line LiPo 6S 1300mAh battery",
      imageUrl: null,
      classification: { category: "battery", confidence: "high" },
      ...overrides,
    },
    extraction: {
      extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
      category: "battery",
      specifications: {
        chemistry: { value: "lipo", confidence: "high", evidence: "LiPo" },
        cellCount: { value: 6, confidence: "high", evidence: "6S" },
        capacityMah: {
          value: 1300,
          confidence: "high",
          evidence: "1300mAh",
        },
      },
    },
  };
}

function completeOverrides(
  overrides: BatteryPublicationDraftOverrides = {},
): BatteryPublicationDraftOverrides {
  const { specifications: specificationOverrides, ...identityOverrides } =
    overrides;

  return {
    brand: "Tattu",
    model: "R-Line 6S 1300",
    slug: "tattu-r-line-6s-1300",
    description: null,
    imageUrl: null,
    specifications: specifications(specificationOverrides),
    ...identityOverrides,
  };
}

function input(
  overrides: BatteryPublicationDraftOverrides = completeOverrides(),
): PublishBatteryProviderProductInput {
  return {
    providerProductId: "provider-product-battery-1",
    overrides,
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

function createRepository({
  existingPublication = null,
  transactionOverrides = {},
  failTransaction,
}: {
  existingPublication?: ProviderProductPublication | null;
  transactionOverrides?: Partial<BatteryPublicationTransaction>;
  failTransaction?: Error;
} = {}) {
  const calls: string[] = [];
  const createdComponents: BatterySpecifications[] = [];
  const transaction: BatteryPublicationTransaction = {
    publicationRepository: publicationRepository(),
    async lockProviderProductForPublication() {
      calls.push("lock");
      return true;
    },
    async getBatteryPublicationSource() {
      calls.push("source");
      return source();
    },
    async getPublicationByProviderProductId() {
      calls.push("publication");
      return existingPublication;
    },
    async getPublicCategoryBySlug() {
      calls.push("category");
      return { id: "category-battery", slug: "battery" };
    },
    async findPublicComponentSlugConflict() {
      calls.push("slug");
      return null;
    },
    async createPublicComponent(createInput) {
      calls.push("component");
      createdComponents.push(createInput.specifications);
      return {
        id: "component-battery-1",
        categoryId: createInput.categoryId,
        brand: createInput.brand,
        model: createInput.model,
        slug: createInput.slug,
        description: createInput.description,
        imageUrl: createInput.imageUrl,
        specifications: createInput.specifications,
        priceCents: null,
        catalogStatus: "active",
        withdrawnAt: null,
      };
    },
    async publishProviderProduct(publishInput) {
      calls.push("publish");
      return {
        providerProductId: publishInput.providerProductId,
        publicationId: "publication-1",
        previousStatus: "unpublished",
        currentStatus: "published",
        previousPublicComponentId: null,
        currentPublicComponentId: publishInput.publicComponentId,
        changed: true,
        eventId: "event-1",
      };
    },
    ...transactionOverrides,
  };
  const repository: BatteryPublicationRepository = {
    async withTransaction(operation) {
      if (failTransaction) {
        throw failTransaction;
      }

      return operation(transaction);
    },
  };

  return { repository, transaction, calls, createdComponents };
}

function publish(
  repository: BatteryPublicationRepository,
  publicationInput: PublishBatteryProviderProductInput = input(),
) {
  return publishBatteryProviderProduct({
    repository,
    input: publicationInput,
    clock: { now: () => CLOCK_NOW },
  });
}

describe("battery provider product publication", () => {
  it("accepts a valid battery publication input", async () => {
    await expect(publish(createRepository().repository)).resolves.toMatchObject({
      providerProductId: "provider-product-battery-1",
      publicationStatus: "published",
    });
  });

  it("validates specifications through the battery catalog schema", async () => {
    const overrides = completeOverrides({
      specifications: { cell_count: 0 },
    });

    await expect(
      publish(createRepository().repository, input(overrides)),
    ).rejects.toMatchObject({ code: "draft-not-ready" });
  });

  it("rejects an unknown battery specification property", async () => {
    const specificationOverrides = {
      ...specifications(),
      unknown_battery_field: 42,
    };
    const overrides = {
      ...completeOverrides(),
      specifications: specificationOverrides,
    };

    await expect(
      publish(createRepository().repository, input(overrides)),
    ).rejects.toMatchObject({ code: "draft-not-ready" });
  });

  it("rejects a burst discharge rate below the continuous rate", async () => {
    const overrides = completeOverrides({
      specifications: {
        continuous_discharge_c: 150,
        burst_discharge_c: 100,
      },
    });

    await expect(
      publish(createRepository().repository, input(overrides)),
    ).rejects.toMatchObject({ code: "draft-not-ready" });
  });

  it("requests the exact battery public category from the repository", async () => {
    const getPublicCategoryBySlug = vi.fn(async () => ({
      id: "category-battery",
      slug: "battery" as const,
    }));
    const fake = createRepository({
      transactionOverrides: { getPublicCategoryBySlug },
    });

    await publish(fake.repository);

    expect(getPublicCategoryBySlug).toHaveBeenCalledExactlyOnceWith({
      slug: "battery",
    });
  });

  it("passes exactly the seven canonical battery specification keys", async () => {
    const fake = createRepository();

    await publish(fake.repository);

    expect(Object.keys(fake.createdComponents[0] ?? {}).sort()).toEqual([
      "battery_weight_grams",
      "burst_discharge_c",
      "capacity_mah",
      "cell_count",
      "chemistry",
      "connector_type",
      "continuous_discharge_c",
    ]);
  });

  it("returns a result correlated with battery", async () => {
    await expect(publish(createRepository().repository)).resolves.toEqual({
      providerProductId: "provider-product-battery-1",
      publicComponentId: "component-battery-1",
      publicationId: "publication-1",
      category: "battery",
      slug: "tattu-r-line-6s-1300",
      publicationStatus: "published",
      componentCatalogStatus: "active",
      acknowledgedWarningCodes: [],
      changed: true,
    });
  });

  it("performs a first publication through the common ordered workflow", async () => {
    const fake = createRepository();

    await publish(fake.repository);

    expect(fake.calls).toEqual([
      "lock",
      "source",
      "publication",
      "category",
      "slug",
      "component",
      "publish",
    ]);
  });

  it("rejects an already published publication", async () => {
    const fake = createRepository({
      existingPublication: publication({
        publicComponentId: "component-existing",
        publicationStatus: "published",
        publishedAt: CLOCK_NOW,
      }),
    });

    await expect(publish(fake.repository)).rejects.toMatchObject({
      code: "publication-already-published",
    });
    expect(fake.calls).toEqual(["lock", "source", "publication"]);
  });

  it("rejects an unpublished publication already linked to a component", async () => {
    const fake = createRepository({
      existingPublication: publication({
        publicComponentId: "component-existing",
      }),
    });

    await expect(publish(fake.repository)).rejects.toMatchObject({
      code: "publication-already-linked",
    });
    expect(fake.calls).toEqual(["lock", "source", "publication"]);
  });

  it("does not silently reactivate a withdrawn publication", async () => {
    const fake = createRepository({
      existingPublication: publication({
        publicComponentId: "component-existing",
        publicationStatus: "withdrawn",
        withdrawnAt: CLOCK_NOW,
      }),
    });

    await expect(publish(fake.repository)).rejects.toMatchObject({
      code: "publication-withdrawn",
    });
    expect(fake.calls).not.toContain("publish");
  });

  it("maps unexpected repository failures to the battery repository contract", async () => {
    const infrastructureError = new Error(
      "postgres://user:secret@remote.example/db",
    );
    const fake = createRepository({ failTransaction: infrastructureError });

    await expect(publish(fake.repository)).rejects.toMatchObject({
      code: "repository-error",
      message: "Publication batterie impossible.",
    });
  });
});
