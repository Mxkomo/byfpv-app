import { isSupportedProductSpecCategory } from "./product-spec-extractor";
import type {
  ProductSpecExtractionRepository,
  ProductSpecExtractionResult,
  ProviderProductForSpecExtraction,
} from "./product-spec-types";

export type InMemoryProductSpecExtraction = {
  providerProductId: string;
  result: ProductSpecExtractionResult;
  extractedAt: Date;
  extractorVersion: string;
};

type InMemoryProductForSpecExtraction = Omit<
  ProviderProductForSpecExtraction,
  "classificationCategory"
> & {
  classificationCategory: string;
};

function extractionKey(providerProductId: string, extractorVersion: string) {
  return `${providerProductId}:${extractorVersion}`;
}

export function createInMemoryProductSpecExtractionRepository({
  products,
  extractions = [],
}: {
  products: InMemoryProductForSpecExtraction[];
  extractions?: InMemoryProductSpecExtraction[];
}) {
  const productStore = products.map((product) => ({
    ...product,
    rawPayload: structuredClone(product.rawPayload),
  }));
  const extractionStore = new Map<string, InMemoryProductSpecExtraction>();

  for (const extraction of extractions) {
    extractionStore.set(
      extractionKey(extraction.providerProductId, extraction.extractorVersion),
      structuredClone(extraction),
    );
  }

  const repository: ProductSpecExtractionRepository = {
    async getProductsToExtract(input) {
      return productStore
        .filter(
          (product) =>
            isSupportedProductSpecCategory(product.classificationCategory) &&
            !extractionStore.has(extractionKey(product.id, input.extractorVersion)),
        )
        .slice(0, input.limit)
        .map((product) => {
          if (!isSupportedProductSpecCategory(product.classificationCategory)) {
            throw new Error("Unsupported product spec category after filtering.");
          }

          return {
            ...product,
            rawPayload: structuredClone(product.rawPayload),
            classificationCategory: product.classificationCategory,
          };
        });
    },

    async saveExtraction(input) {
      extractionStore.set(
        extractionKey(input.providerProductId, input.extractorVersion),
        {
          providerProductId: input.providerProductId,
          result: structuredClone(input.result),
          extractedAt: input.extractedAt,
          extractorVersion: input.extractorVersion,
        },
      );
    },
  };

  return {
    repository,
    get extractions() {
      return Array.from(extractionStore.values()).map((extraction) =>
        structuredClone(extraction),
      );
    },
  };
}
