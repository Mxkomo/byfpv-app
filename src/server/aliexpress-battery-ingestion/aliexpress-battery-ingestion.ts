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
import type { BatterySpecs } from "../product-spec-extraction/product-spec-types";

export type AliExpressBatteryImportInput = AliExpressCategoryImportInput;
export type AliExpressBatteryImportRepositories = AliExpressCategoryImportRepositories;

/** Aucune ambiguïté de variante connue n'est modélisée pour les batteries :
 * une annonce AliExpress correspond en pratique à une seule chimie/capacité/
 * nombre de cellules par SKU observé. */
export type AliExpressBatteryImportAnalysis = Readonly<Record<string, never>>;
export type AliExpressBatteryImportSummary =
  AliExpressCategoryImportSummary<AliExpressBatteryImportAnalysis>;

const BATTERY_IMPORT_PROFILE = {
  category: "battery",
  displayName: "Battery",
  analyze() {
    return {};
  },
} as const satisfies AliExpressCategoryImportProfile<AliExpressBatteryImportAnalysis>;

export function assertLocalAliExpressBatteryImportDatabase(
  config: ProductIngestionDatabaseConfig,
) {
  if (!isLocalProductIngestionDatabase(config)) {
    throw new AliExpressCategoryImportError(
      "configuration",
      "Import Battery AliExpress refusé: DATABASE_URL doit cibler une base locale.",
    );
  }
}

export async function runAliExpressBatteryImport({
  source,
  repositories,
  lookupRepository,
  input,
  clock,
}: Readonly<{
  source: ProductIngestionSource;
  repositories?: AliExpressBatteryImportRepositories;
  lookupRepository?: AliExpressCategoryImportLookupRepository;
  input: AliExpressBatteryImportInput;
  clock?: Readonly<{ now(): Date }>;
}>): Promise<AliExpressBatteryImportSummary> {
  return runAliExpressCategoryImport({
    source,
    repositories,
    lookupRepository,
    profile: BATTERY_IMPORT_PROFILE,
    input,
    clock,
  });
}

function batterySpecs(
  extraction: AliExpressBatteryImportSummary["items"][number]["extraction"],
): BatterySpecs {
  return extraction?.category === "battery" ? extraction.specs : {};
}

export function createSafeAliExpressBatteryImportSummary(
  summary: AliExpressBatteryImportSummary,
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
    batteryClassificationCount: summary.targetCategoryCount,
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
      extractedBatterySpecs: batterySpecs(item.extraction),
      persistenceOperation: item.persistenceOperation,
      status: item.status,
      issues: item.issues,
    })),
    rejections: summary.rejections,
  };
}
