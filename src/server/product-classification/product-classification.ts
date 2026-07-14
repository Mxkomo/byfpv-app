import { z } from "zod";
import {
  classifyFpvProduct,
  FPV_PRODUCT_CLASSIFIER_VERSION,
  type ProductClassificationInput,
  type ProductClassificationResult,
} from "./fpv-product-classifier";
import { ProductClassificationError } from "./product-classification-errors";
import type {
  ProductClassificationBatchSummary,
  ProductClassificationRepository,
} from "./product-classification-types";

type ProductClassificationClock = {
  now(): Date;
};

type ProductClassifier = (
  input: ProductClassificationInput,
) => ProductClassificationResult;

const ProductClassificationBatchInputSchema = z.object({
  limit: z.number().int().min(1).max(100),
});

function createEmptySummary(): ProductClassificationBatchSummary {
  return {
    processedCount: 0,
    classifiedCount: 0,
    unknownCount: 0,
    highConfidenceCount: 0,
    mediumConfidenceCount: 0,
    lowConfidenceCount: 0,
  };
}

function incrementSummary(
  summary: ProductClassificationBatchSummary,
  result: ProductClassificationResult,
) {
  return {
    processedCount: summary.processedCount + 1,
    classifiedCount:
      summary.classifiedCount + (result.category === "unknown" ? 0 : 1),
    unknownCount: summary.unknownCount + (result.category === "unknown" ? 1 : 0),
    highConfidenceCount:
      summary.highConfidenceCount + (result.confidence === "high" ? 1 : 0),
    mediumConfidenceCount:
      summary.mediumConfidenceCount + (result.confidence === "medium" ? 1 : 0),
    lowConfidenceCount:
      summary.lowConfidenceCount + (result.confidence === "low" ? 1 : 0),
  };
}

export async function runProductClassificationBatch({
  repository,
  classifier = classifyFpvProduct,
  limit,
  clock = { now: () => new Date() },
}: {
  repository: ProductClassificationRepository;
  classifier?: ProductClassifier;
  limit: number;
  clock?: ProductClassificationClock;
}): Promise<ProductClassificationBatchSummary> {
  const parsed = ProductClassificationBatchInputSchema.safeParse({ limit });

  if (!parsed.success) {
    throw new ProductClassificationError(
      "invalid-input",
      "Entrée de classification invalide.",
    );
  }

  const products = await repository.getUnclassifiedProducts({
    limit: parsed.data.limit,
    classifierVersion: FPV_PRODUCT_CLASSIFIER_VERSION,
  });
  let summary = createEmptySummary();

  for (const product of products) {
    const result = classifier({
      title: product.title,
      rawPayload: product.rawPayload,
    });

    await repository.saveClassification({
      productId: product.id,
      result,
      classifiedAt: clock.now(),
      classifierVersion: FPV_PRODUCT_CLASSIFIER_VERSION,
    });

    summary = incrementSummary(summary, result);
  }

  return summary;
}
