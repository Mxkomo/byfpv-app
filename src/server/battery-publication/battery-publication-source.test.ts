import { describe, expect, it, vi } from "vitest";
import type {
  ComponentPublicationProviderSource,
} from "../component-publication/postgres-component-publication-types";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../product-spec-extraction/product-spec-extractor";
import { BatteryPublicationError } from "./battery-publication-errors";
import {
  createBatteryPublicationSourceReader,
  loadBatteryPublicationSource,
  narrowBatteryPublicationExtraction,
  toBatteryPublicationDraftProviderProduct,
} from "./battery-publication-source";
import type { BatteryPublicationSource } from "./battery-publication-types";
import {
  toBatteryPublicationSourceFromPostgresRow,
  type BatteryPublicationSourceRow,
} from "./postgres-battery-publication-mappers";

function commonSource(
  overrides: Partial<ComponentPublicationProviderSource> = {},
): ComponentPublicationProviderSource {
  return {
    providerProduct: {
      id: "provider-product-battery-1",
      reviewStatus: "approved",
      reviewedCategory: "battery",
      title: "Tattu R-Line LiPo 6S 1300mAh battery",
      imageUrl: "https://example.test/battery.jpg",
      classification: { category: "battery", confidence: "high" },
    },
    extraction: {
      extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
      category: "battery",
      specifications: {
        cellCount: { value: 6, confidence: "high", evidence: "6S" },
        capacityMah: {
          value: 1300,
          confidence: "medium",
          evidence: "1300mAh",
        },
        chemistry: {
          value: "lipo",
          confidence: "high",
          evidence: "LiPo",
        },
      },
    },
    ...overrides,
  };
}

function sourceReader(source: ComponentPublicationProviderSource | null) {
  const read = vi.fn(async () => source);

  return {
    read,
    reader: createBatteryPublicationSourceReader({
      sourceReader: {
        getProviderProductPublicationSource: read,
      },
    }),
  };
}

function validSourceRow(
  overrides: Partial<BatteryPublicationSourceRow> = {},
): BatteryPublicationSourceRow {
  return {
    id: "provider-product-battery-1",
    review_status: "approved",
    reviewed_category: "battery",
    title: "Tattu R-Line LiPo 6S 1300mAh battery",
    image_url: "https://example.test/battery.jpg",
    classification_category: "battery",
    classification_confidence: "high",
    extraction_extractor_version: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
    extraction_category: "battery",
    extraction_specs: {
      cellCount: { value: 6, confidence: "high", evidence: "6S" },
      capacityMah: {
        value: 1300,
        confidence: "medium",
        evidence: "1300mAh",
      },
      chemistry: {
        value: "lipo",
        confidence: "high",
        evidence: "LiPo",
      },
    },
    ...overrides,
  };
}

async function load(source: ComponentPublicationProviderSource | null) {
  const fake = sourceReader(source);
  const result = await loadBatteryPublicationSource({
    reader: fake.reader,
    providerProductId: "provider-product-battery-1",
  });

  return { ...fake, result };
}

describe("battery publication source read path", () => {
  it("reads the requested providerProductId", async () => {
    const fake = await load(commonSource());

    expect(fake.read).toHaveBeenCalledExactlyOnceWith({
      providerProductId: "provider-product-battery-1",
      extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
    });
  });

  it("maps the provider product review status", async () => {
    expect((await load(commonSource())).result.providerProduct.reviewStatus).toBe(
      "approved",
    );
  });

  it("maps battery as the reviewed category", async () => {
    expect(
      (await load(commonSource())).result.providerProduct.reviewedCategory,
    ).toBe("battery");
  });

  it("maps the exact provider title and image", async () => {
    const source = (await load(commonSource())).result;
    const providerProduct = source.providerProduct;

    expect({
      title: providerProduct.title,
      imageUrl: providerProduct.imageUrl,
    }).toEqual({
      title: "Tattu R-Line LiPo 6S 1300mAh battery",
      imageUrl: "https://example.test/battery.jpg",
    });
    expect(
      toBatteryPublicationDraftProviderProduct({
        providerProduct,
        providerProductId: "provider-product-battery-1",
      }),
    ).toMatchObject({
      providerProductId: "provider-product-battery-1",
      title: providerProduct.title,
      imageUrl: providerProduct.imageUrl,
    });
  });

  it("maps the battery classification", async () => {
    expect(
      (await load(commonSource())).result.providerProduct.classification,
    ).toEqual({ category: "battery", confidence: "high" });
  });

  it("maps a battery extraction", async () => {
    expect((await load(commonSource())).result.extraction).toMatchObject({
      category: "battery",
      specifications: {
        cellCount: { value: 6 },
        capacityMah: { value: 1300 },
        chemistry: { value: "lipo" },
      },
    });
  });

  it("keeps the current extractor version", async () => {
    expect((await load(commonSource())).result.extraction).toMatchObject({
      extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
    });
  });

  it("keeps only the three existing extracted battery specs", () => {
    const source = toBatteryPublicationSourceFromPostgresRow(validSourceRow());

    if (!source.extraction || source.extraction.category !== "battery") {
      throw new Error("Expected a battery extraction.");
    }

    expect(Object.keys(source.extraction.specifications).sort()).toEqual([
      "capacityMah",
      "cellCount",
      "chemistry",
    ]);
  });

  it("accepts an absent extraction as null", async () => {
    const result = await load(commonSource({ extraction: null }));

    expect(result.result.extraction).toBeNull();
    expect(narrowBatteryPublicationExtraction(null)).toBeNull();
  });

  it("rejects a reviewed category other than battery", async () => {
    const providerProduct = {
      ...commonSource().providerProduct,
      reviewedCategory: "motor" as const,
    };
    const fake = sourceReader(commonSource({ providerProduct }));

    await expect(
      loadBatteryPublicationSource({
        reader: fake.reader,
        providerProductId: "provider-product-battery-1",
      }),
    ).rejects.toEqual(
      new BatteryPublicationError(
        "unsupported-category",
        "La catégorie revue doit être battery.",
      ),
    );
  });

  it("rejects extraction from another category", () => {
    const extraction: BatteryPublicationSource["extraction"] = {
      extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
      category: "frame",
    };

    expect(() => narrowBatteryPublicationExtraction(extraction)).toThrowError(
      expect.objectContaining({ code: "unsupported-category" }),
    );
  });

  it("maps missing products and invalid database rows to nominal errors", async () => {
    const fake = sourceReader(null);

    await expect(
      loadBatteryPublicationSource({
        reader: fake.reader,
        providerProductId: "provider-product-battery-1",
      }),
    ).rejects.toMatchObject({ code: "provider-product-not-found" });
    expect(() =>
      toBatteryPublicationSourceFromPostgresRow(
        validSourceRow({ classification_confidence: null }),
      ),
    ).toThrowError(expect.objectContaining({ code: "invalid-database-data" }));
    expect(() =>
      toBatteryPublicationSourceFromPostgresRow(
        validSourceRow({
          extraction_specs: {
            cellCount: { value: 6, confidence: "high", evidence: "6S" },
            unsupportedBatteryField: {
              value: "XT60",
              confidence: "high",
              evidence: "XT60",
            },
          },
        }),
      ),
    ).toThrowError(expect.objectContaining({ code: "invalid-database-data" }));
  });

});
