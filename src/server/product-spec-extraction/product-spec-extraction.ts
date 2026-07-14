import { z } from "zod";
import {
  countExtractedSpecs,
  extractProductSpecs,
  FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
  isSupportedProductSpecCategory,
} from "./product-spec-extractor";
import { ProductSpecExtractionError } from "./product-spec-extraction-errors";
import type {
  ProductSpecExtractionBatchSummary,
  ProductSpecExtractionInput,
  ProductSpecExtractionRepository,
  ProductSpecExtractionResult,
} from "./product-spec-types";

type ProductSpecExtractionClock = {
  now(): Date;
};

type ProductSpecExtractor = (
  input: ProductSpecExtractionInput,
) => ProductSpecExtractionResult;

const ProductSpecExtractionBatchInputSchema = z.object({
  limit: z.number().int().min(1).max(100),
});

function emptySummary(): ProductSpecExtractionBatchSummary {
  return {
    processedCount: 0,
    extractedProductCount: 0,
    emptyExtractionCount: 0,
    extractedSpecCount: 0,
    skippedUnsupportedCategoryCount: 0,
  };
}

export async function runProductSpecExtractionBatch({
  repository,
  extractor = extractProductSpecs,
  limit,
  clock = { now: () => new Date() },
}: {
  repository: ProductSpecExtractionRepository;
  extractor?: ProductSpecExtractor;
  limit: number;
  clock?: ProductSpecExtractionClock;
}): Promise<ProductSpecExtractionBatchSummary> {
  const parsed = ProductSpecExtractionBatchInputSchema.safeParse({ limit });

  if (!parsed.success) {
    throw new ProductSpecExtractionError(
      "invalid-input",
      "Entrée d’extraction de spécifications invalide.",
    );
  }

  const products = await repository.getProductsToExtract({
    limit: parsed.data.limit,
    extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
  });
  let summary = emptySummary();

  for (const product of products) {
    if (!isSupportedProductSpecCategory(product.classificationCategory)) {
      summary = {
        ...summary,
        skippedUnsupportedCategoryCount: summary.skippedUnsupportedCategoryCount + 1,
      };
      continue;
    }

    const result = extractor({
      category: product.classificationCategory,
      title: product.title,
      rawPayload: product.rawPayload,
    });
    const specCount = countExtractedSpecs(result);

    await repository.saveExtraction({
      providerProductId: product.id,
      result,
      extractedAt: clock.now(),
      extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
    });

    summary = {
      ...summary,
      processedCount: summary.processedCount + 1,
      extractedProductCount:
        summary.extractedProductCount + (specCount > 0 ? 1 : 0),
      emptyExtractionCount:
        summary.emptyExtractionCount + (specCount === 0 ? 1 : 0),
      extractedSpecCount: summary.extractedSpecCount + specCount,
    };
  }

  return summary;
}
