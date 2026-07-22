import { describe, expect, it, vi } from "vitest";
import type { ComponentPublicationProviderSource } from "../component-publication";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../product-spec-extraction/product-spec-extractor";
import {
  createFlightControllerPublicationSourceReader,
  loadFlightControllerPublicationSource,
  narrowFlightControllerPublicationExtraction,
} from "./flight-controller-publication-source";
import type { FlightControllerPublicationSource } from "./flight-controller-publication-types";
import {
  parseFlightControllerPublicationExtractionSpecifications,
  toFlightControllerPublicationSourceFromPostgresRow,
} from "./postgres-flight-controller-publication-mappers";

function commonSource(
  overrides: Partial<ComponentPublicationProviderSource> = {},
): ComponentPublicationProviderSource {
  return {
    providerProduct: {
      id: "provider-product-fc-1",
      reviewStatus: "approved",
      reviewedCategory: "flight-controller",
      title: "SpeedyBee F405 V4 Flight Controller BMI270",
      imageUrl: "https://example.test/fc.jpg",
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
          confidence: "medium",
          evidence: "30.5 x 30.5 mm",
        },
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
    value: createFlightControllerPublicationSourceReader({
      sourceReader: { getProviderProductPublicationSource: read },
    }),
  };
}

describe("flight controller publication source", () => {
  it("loads the shared source and maps exactly five extracted fields", async () => {
    const sourceReader = reader(commonSource());
    const result = await loadFlightControllerPublicationSource({
      reader: sourceReader.value,
      providerProductId: " provider-product-fc-1 ",
    });

    expect(sourceReader.read).toHaveBeenCalledExactlyOnceWith({
      providerProductId: "provider-product-fc-1",
      extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
    });
    expect(result.providerProduct).toMatchObject({
      reviewStatus: "approved",
      reviewedCategory: "flight-controller",
      classification: { category: "flight-controller", confidence: "high" },
    });
    expect(result.extraction).toEqual(commonSource().extraction);
    expect(
      Object.keys(result.extraction?.category === "flight-controller"
        ? result.extraction.specifications
        : {}),
    ).toEqual([
      "mcu",
      "gyro",
      "mountingPatternMm",
      "inputCellMin",
      "inputCellMax",
    ]);
  });

  it("keeps an absent extraction nullable for an incomplete draft", async () => {
    const result = await loadFlightControllerPublicationSource({
      reader: reader(commonSource({ extraction: null })).value,
      providerProductId: "provider-product-fc-1",
    });

    expect(result.extraction).toBeNull();
    expect(narrowFlightControllerPublicationExtraction(result.extraction)).toBeNull();
  });

  it("rejects missing products and incompatible review categories", async () => {
    await expect(
      loadFlightControllerPublicationSource({
        reader: reader(null).value,
        providerProductId: "provider-product-fc-1",
      }),
    ).rejects.toMatchObject({ code: "provider-product-not-found" });

    const wrongReview = commonSource({
      providerProduct: {
        ...commonSource().providerProduct,
        reviewedCategory: "esc",
      },
    });
    await expect(
      loadFlightControllerPublicationSource({
        reader: reader(wrongReview).value,
        providerProductId: "provider-product-fc-1",
      }),
    ).rejects.toMatchObject({ code: "unsupported-category" });
  });

  it("rejects incompatible extraction categories and versions", () => {
    const wrongCategory: FlightControllerPublicationSource["extraction"] = {
      extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
      category: "esc",
    };
    expect(() =>
      narrowFlightControllerPublicationExtraction(wrongCategory),
    ).toThrowError(expect.objectContaining({ code: "unsupported-category" }));

    const wrongVersion = {
      ...commonSource().extraction,
      extractorVersion: "obsolete",
    } as FlightControllerPublicationSource["extraction"];
    expect(() =>
      narrowFlightControllerPublicationExtraction(wrongVersion),
    ).toThrowError(expect.objectContaining({ code: "unsupported-version" }));
  });

  it("rejects unsafe PostgreSQL extraction data and parses a nominal row", () => {
    expect(() =>
      parseFlightControllerPublicationExtractionSpecifications({
        mcu: { value: "F999", confidence: "high", evidence: "F999" },
      }),
    ).toThrowError(expect.objectContaining({ code: "invalid-database-data" }));

    const source = toFlightControllerPublicationSourceFromPostgresRow({
      id: "provider-product-fc-1",
      review_status: "approved",
      reviewed_category: "flight-controller",
      title: "SpeedyBee F405 V4 Flight Controller BMI270",
      image_url: null,
      classification_category: "flight-controller",
      classification_confidence: "high",
      extraction_extractor_version: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
      extraction_category: "flight-controller",
      extraction_specs: commonSource().extraction?.specifications ?? null,
    });

    expect(source.extraction).toMatchObject({
      category: "flight-controller",
      specifications: {
        mcu: { value: "F405" },
        gyro: { value: "BMI270" },
        mountingPatternMm: { value: { widthMm: 30.5, heightMm: 30.5 } },
        inputCellMin: { value: 3 },
        inputCellMax: { value: 6 },
      },
    });
    expect(JSON.stringify(source)).not.toMatch(/market|offer|price/i);
  });
});
