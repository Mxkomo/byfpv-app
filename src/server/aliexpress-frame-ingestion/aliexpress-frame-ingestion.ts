import {
  countCategoryImportExtractedSpecs,
  AliExpressCategoryImportError,
  runAliExpressCategoryImport,
  type AliExpressCategoryImportProfile,
  type AliExpressCategoryImportInput,
  type AliExpressCategoryImportLookupRepository,
  type AliExpressCategoryImportRepositories,
  type AliExpressCategoryImportSummary,
} from "../aliexpress-category-ingestion/aliexpress-category-ingestion";
import type { ProductIngestionSource } from "../product-ingestion/product-ingestion-types";
import {
  isLocalProductIngestionDatabase,
  type ProductIngestionDatabaseConfig,
} from "../product-ingestion/database-config";
import type { FrameSpecs } from "../product-spec-extraction/product-spec-types";
import {
  analyzeFrameProviderVariantAmbiguity,
  type FrameVariantAmbiguityAnalysis,
} from "./frame-variant-ambiguity";

export type AliExpressFrameImportInput = AliExpressCategoryImportInput;
export type AliExpressFrameImportRepositories = AliExpressCategoryImportRepositories;
export type AliExpressFrameImportSummary =
  AliExpressCategoryImportSummary<FrameVariantAmbiguityAnalysis>;

const FRAME_IMPORT_PROFILE = {
  category: "frame",
  displayName: "Frame",
  analyze({ record, classification }) {
    return analyzeFrameProviderVariantAmbiguity({
      title: record.normalized.title,
      rawPayload: record.snapshot.rawPayload,
      classification,
    });
  },
} as const satisfies AliExpressCategoryImportProfile<FrameVariantAmbiguityAnalysis>;

export function assertLocalAliExpressFrameImportDatabase(
  config: ProductIngestionDatabaseConfig,
) {
  if (!isLocalProductIngestionDatabase(config)) {
    throw new AliExpressCategoryImportError(
      "configuration",
      "Import Frame AliExpress refusé: DATABASE_URL doit cibler une base locale.",
    );
  }
}

export async function runAliExpressFrameImport({
  source,
  repositories,
  lookupRepository,
  input,
  clock,
}: Readonly<{
  source: ProductIngestionSource;
  repositories?: AliExpressFrameImportRepositories;
  lookupRepository?: AliExpressCategoryImportLookupRepository;
  input: AliExpressFrameImportInput;
  clock?: Readonly<{ now(): Date }>;
}>): Promise<AliExpressFrameImportSummary> {
  return runAliExpressCategoryImport({
    source,
    repositories,
    lookupRepository,
    profile: FRAME_IMPORT_PROFILE,
    input,
    clock,
  });
}

function frameSpecs(
  extraction: AliExpressFrameImportSummary["items"][number]["extraction"],
): FrameSpecs {
  return extraction?.category === "frame" ? extraction.specs : {};
}

export function createSafeAliExpressFrameImportSummary(
  summary: AliExpressFrameImportSummary,
) {
  return {
    dryRun: summary.dryRun,
    query: summary.query,
    market: summary.market,
    currency: summary.currency,
    receivedCount: summary.receivedCount,
    validCount: summary.validCount,
    rejectedCount: summary.rejectedCount,
    persistedCount: summary.persistedCount,
    createdCount: summary.createdCount,
    updatedCount: summary.updatedCount,
    frameClassificationCount: summary.targetCategoryCount,
    unknownClassificationCount: summary.unknownClassificationCount,
    missingAffiliateLinkCount: summary.missingAffiliateLinkCount,
    products: summary.items.map((item) => ({
      externalProductId: item.externalProductId,
      title: item.title,
      imageAvailable: item.imageAvailable,
      price: item.price,
      offerScope: item.offerScope,
      providerVariantId: item.providerVariantId,
      affiliateUrlAvailable: item.affiliateUrlAvailable,
      classificationCategory: item.classification.category,
      classificationConfidence: item.classification.confidence,
      extractedSpecCount: countCategoryImportExtractedSpecs(item.extraction),
      extractedFrameSpecs: frameSpecs(item.extraction),
      ambiguities: item.analysis.ambiguities,
      persistenceOperation: item.persistenceOperation,
      decision: "importable" as const,
      status: item.status,
      issues: item.issues,
    })),
    rejections: summary.rejections.map((rejection) => ({
      ...rejection,
      decision: "rejected" as const,
    })),
  };
}
