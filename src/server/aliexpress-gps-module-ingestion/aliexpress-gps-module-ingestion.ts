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
import type { GpsModuleSpecs } from "../product-spec-extraction/product-spec-types";

export type AliExpressGpsModuleImportInput = AliExpressCategoryImportInput;
export type AliExpressGpsModuleImportRepositories = AliExpressCategoryImportRepositories;

/** Aucune ambiguïté de variante connue n'est modélisée pour les modules
 * GPS : une annonce AliExpress correspond en pratique à un seul module. */
export type AliExpressGpsModuleImportAnalysis = Readonly<Record<string, never>>;
export type AliExpressGpsModuleImportSummary =
  AliExpressCategoryImportSummary<AliExpressGpsModuleImportAnalysis>;

const GPS_MODULE_IMPORT_PROFILE = {
  category: "gps-module",
  displayName: "GPS Module",
  analyze() {
    return {};
  },
} as const satisfies AliExpressCategoryImportProfile<AliExpressGpsModuleImportAnalysis>;

export function assertLocalAliExpressGpsModuleImportDatabase(
  config: ProductIngestionDatabaseConfig,
) {
  if (!isLocalProductIngestionDatabase(config)) {
    throw new AliExpressCategoryImportError(
      "configuration",
      "Import GPS Module AliExpress refusé: DATABASE_URL doit cibler une base locale.",
    );
  }
}

export async function runAliExpressGpsModuleImport({
  source,
  repositories,
  lookupRepository,
  input,
  clock,
}: Readonly<{
  source: ProductIngestionSource;
  repositories?: AliExpressGpsModuleImportRepositories;
  lookupRepository?: AliExpressCategoryImportLookupRepository;
  input: AliExpressGpsModuleImportInput;
  clock?: Readonly<{ now(): Date }>;
}>): Promise<AliExpressGpsModuleImportSummary> {
  return runAliExpressCategoryImport({
    source,
    repositories,
    lookupRepository,
    profile: GPS_MODULE_IMPORT_PROFILE,
    input,
    clock,
  });
}

function gpsModuleSpecs(
  extraction: AliExpressGpsModuleImportSummary["items"][number]["extraction"],
): GpsModuleSpecs {
  return extraction?.category === "gps-module" ? extraction.specs : {};
}

export function createSafeAliExpressGpsModuleImportSummary(
  summary: AliExpressGpsModuleImportSummary,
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
    gpsModuleClassificationCount: summary.targetCategoryCount,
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
      extractedGpsModuleSpecs: gpsModuleSpecs(item.extraction),
      persistenceOperation: item.persistenceOperation,
      status: item.status,
      issues: item.issues,
    })),
    rejections: summary.rejections,
  };
}
