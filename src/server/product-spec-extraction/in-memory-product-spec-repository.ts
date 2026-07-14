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

function extractionKey(providerProductId: string, extractorVersion: string) {
  return `${providerProductId}:${extractorVersion}`;
}

export function createInMemoryProductSpecExtractionRepository({
  products,
  extractions = [],
}: {
  products: ProviderProductForSpecExtraction[];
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
            !extractionStore.has(extractionKey(product.id, input.extractorVersion)),
        )
        .slice(0, input.limit)
        .map((product) => ({
          ...product,
          rawPayload: structuredClone(product.rawPayload),
        }));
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
