import { describe, expect, it, vi } from "vitest";
import type { ComponentPublicationProviderSource } from "../component-publication";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../product-spec-extraction/product-spec-extractor";
import {
  createEscPublicationSourceReader,
  loadEscPublicationSource,
  narrowEscPublicationExtraction,
} from "./esc-publication-source";
import type { EscPublicationSource } from "./esc-publication-types";
import {
  parseEscPublicationExtractionSpecifications,
  toEscPublicationSourceFromPostgresRow,
} from "./postgres-esc-publication-mappers";

function commonSource(
  overrides: Partial<ComponentPublicationProviderSource> = {},
): ComponentPublicationProviderSource {
  return {
    providerProduct: {
      id: "provider-product-esc-1",
      reviewStatus: "approved",
      reviewedCategory: "esc",
      title: "Hobbywing XRotor 60A 4-in-1 ESC",
      imageUrl: "https://example.test/esc.jpg",
      classification: { category: "esc", confidence: "high" },
    },
    extraction: {
      extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
      category: "esc",
      specifications: {
        architecture: { value: "4in1", confidence: "high", evidence: "4-in-1" },
        continuousCurrentA: { value: 60, confidence: "high", evidence: "60A" },
        burstCurrentA: { value: 80, confidence: "medium", evidence: "80A burst" },
        inputCellMin: { value: 3, confidence: "high", evidence: "3-6S" },
        inputCellMax: { value: 6, confidence: "high", evidence: "3-6S" },
      },
    },
    ...overrides,
  };
}

function reader(source: ComponentPublicationProviderSource | null) {
  const read = vi.fn(async () => source);
  return {
    read,
    value: createEscPublicationSourceReader({
      sourceReader: { getProviderProductPublicationSource: read },
    }),
  };
}

describe("esc publication source", () => {
  it("loads the shared source with the exact id and extractor version", async () => {
    const sourceReader = reader(commonSource());
    const result = await loadEscPublicationSource({
      reader: sourceReader.value,
      providerProductId: " provider-product-esc-1 ",
    });

    expect(sourceReader.read).toHaveBeenCalledExactlyOnceWith({
      providerProductId: "provider-product-esc-1",
      extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
    });
    expect(result.providerProduct).toMatchObject({
      reviewedCategory: "esc",
      reviewStatus: "approved",
      classification: { category: "esc", confidence: "high" },
    });
    expect(result.extraction).toEqual(commonSource().extraction);
  });

  it("supports an absent extraction without inventing specifications", async () => {
    const sourceReader = reader(commonSource({ extraction: null }));
    const result = await loadEscPublicationSource({
      reader: sourceReader.value,
      providerProductId: "provider-product-esc-1",
    });
    expect(result.extraction).toBeNull();
    expect(narrowEscPublicationExtraction(result.extraction)).toBeNull();
  });

  it("rejects missing products, wrong review categories, and wrong extractions", async () => {
    await expect(
      loadEscPublicationSource({
        reader: reader(null).value,
        providerProductId: "provider-product-esc-1",
      }),
    ).rejects.toMatchObject({ code: "provider-product-not-found" });

    const wrongReview = commonSource({
      providerProduct: {
        ...commonSource().providerProduct,
        reviewedCategory: "motor",
      },
    });
    await expect(
      loadEscPublicationSource({
        reader: reader(wrongReview).value,
        providerProductId: "provider-product-esc-1",
      }),
    ).rejects.toMatchObject({ code: "unsupported-category" });

    const extraction: EscPublicationSource["extraction"] = {
      extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
      category: "battery",
    };
    expect(() => narrowEscPublicationExtraction(extraction)).toThrowError(
      expect.objectContaining({ code: "unsupported-category" }),
    );
  });

  it("rejects unsupported versions and unsafe PostgreSQL extraction data", () => {
    const extraction = {
      ...commonSource().extraction,
      extractorVersion: "obsolete",
    } as EscPublicationSource["extraction"];
    expect(() => narrowEscPublicationExtraction(extraction)).toThrowError(
      expect.objectContaining({ code: "unsupported-version" }),
    );
    expect(() =>
      parseEscPublicationExtractionSpecifications({
        continuousCurrentA: { value: "60", confidence: "high", evidence: "60A" },
      }),
    ).toThrowError(expect.objectContaining({ code: "invalid-database-data" }));
  });

  it("parses a nominal PostgreSQL row through the shared mapper", () => {
    const source = toEscPublicationSourceFromPostgresRow({
      id: "provider-product-esc-1",
      review_status: "approved",
      reviewed_category: "esc",
      title: "Hobbywing XRotor 60A 4-in-1 ESC",
      image_url: null,
      classification_category: "esc",
      classification_confidence: "high",
      extraction_extractor_version: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
      extraction_category: "esc",
      extraction_specs: commonSource().extraction?.specifications ?? null,
    });
    expect(source.extraction).toMatchObject({
      category: "esc",
      specifications: {
        architecture: { value: "4in1" },
        continuousCurrentA: { value: 60 },
        burstCurrentA: { value: 80 },
        inputCellMin: { value: 3 },
        inputCellMax: { value: 6 },
      },
    });
  });
});
