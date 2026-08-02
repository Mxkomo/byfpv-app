import {
  AliExpressCategoryImportError,
  countCategoryImportExtractedSpecs,
  runAliExpressCategoryImport,
  type AliExpressCategoryImportInput,
  type AliExpressCategoryImportLookupRepository,
  type AliExpressCategoryImportRepositories,
  type AliExpressCategoryImportSummary,
  type AliExpressCategoryImportProfile,
} from "../aliexpress-category-ingestion/aliexpress-category-ingestion";
import { isLocalProductIngestionDatabase, type ProductIngestionDatabaseConfig } from "../product-ingestion/database-config";
import type { ProductIngestionSource } from "../product-ingestion/product-ingestion-types";
import {
  analyzeAliExpressFcEscStackRecord,
  classifyAliExpressFcEscStackRecord,
  extractAliExpressFcEscStackRecord,
  type AliExpressFcEscStackAnalysis,
} from "./fc-esc-stack-analysis";

export type AliExpressFcEscStackImportSummary = AliExpressCategoryImportSummary<AliExpressFcEscStackAnalysis>;

const PROFILE = {
  category: "fc-esc-stack",
  displayName: "FC + ESC Stack",
  classify: classifyAliExpressFcEscStackRecord,
  extract({ record }) { return extractAliExpressFcEscStackRecord(record); },
  analyze({ record }) { return analyzeAliExpressFcEscStackRecord(record); },
} satisfies AliExpressCategoryImportProfile<AliExpressFcEscStackAnalysis>;

export function assertLocalAliExpressFcEscStackImportDatabase(config: ProductIngestionDatabaseConfig) {
  if (!isLocalProductIngestionDatabase(config)) throw new AliExpressCategoryImportError("configuration", "Import FC + ESC Stack AliExpress refusé: DATABASE_URL doit cibler une base locale.");
}

export function runAliExpressFcEscStackImport(input: Readonly<{
  source: ProductIngestionSource;
  repositories?: AliExpressCategoryImportRepositories;
  lookupRepository?: AliExpressCategoryImportLookupRepository;
  input: AliExpressCategoryImportInput;
  clock?: Readonly<{ now(): Date }>;
}>) {
  return runAliExpressCategoryImport({ ...input, profile: PROFILE });
}

export function createSafeAliExpressFcEscStackImportSummary(summary: AliExpressFcEscStackImportSummary) {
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
    stackClassificationCount: summary.targetCategoryCount,
    unknownClassificationCount: summary.unknownClassificationCount,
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
      classificationScore: item.classification.score,
      extractedSpecCount: countCategoryImportExtractedSpecs(item.extraction),
      extractedSpecs: item.extraction?.category === "fc-esc-stack" ? item.extraction.specs : {},
      analysis: item.analysis,
      persistenceOperation: item.persistenceOperation,
      status: item.status,
      issues: item.issues,
    })),
    rejections: summary.rejections,
  };
}
