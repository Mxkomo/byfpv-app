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
import type { BuzzerSpecs } from "../product-spec-extraction/product-spec-types";

export type AliExpressBuzzerImportInput = AliExpressCategoryImportInput;
export type AliExpressBuzzerImportRepositories = AliExpressCategoryImportRepositories;

/** Aucune ambiguïté de variante connue n'est modélisée pour les buzzers :
 * une annonce AliExpress correspond en pratique à un seul buzzer. */
export type AliExpressBuzzerImportAnalysis = Readonly<Record<string, never>>;
export type AliExpressBuzzerImportSummary =
  AliExpressCategoryImportSummary<AliExpressBuzzerImportAnalysis>;

const BUZZER_IMPORT_PROFILE = {
  category: "buzzer",
  displayName: "Buzzer",
  analyze() {
    return {};
  },
} as const satisfies AliExpressCategoryImportProfile<AliExpressBuzzerImportAnalysis>;

export function assertLocalAliExpressBuzzerImportDatabase(
  config: ProductIngestionDatabaseConfig,
) {
  if (!isLocalProductIngestionDatabase(config)) {
    throw new AliExpressCategoryImportError(
      "configuration",
      "Import Buzzer AliExpress refusé: DATABASE_URL doit cibler une base locale.",
    );
  }
}

export async function runAliExpressBuzzerImport({
  source,
  repositories,
  lookupRepository,
  input,
  clock,
}: Readonly<{
  source: ProductIngestionSource;
  repositories?: AliExpressBuzzerImportRepositories;
  lookupRepository?: AliExpressCategoryImportLookupRepository;
  input: AliExpressBuzzerImportInput;
  clock?: Readonly<{ now(): Date }>;
}>): Promise<AliExpressBuzzerImportSummary> {
  return runAliExpressCategoryImport({
    source,
    repositories,
    lookupRepository,
    profile: BUZZER_IMPORT_PROFILE,
    input,
    clock,
  });
}

function buzzerSpecs(
  extraction: AliExpressBuzzerImportSummary["items"][number]["extraction"],
): BuzzerSpecs {
  return extraction?.category === "buzzer" ? extraction.specs : {};
}

export function createSafeAliExpressBuzzerImportSummary(
  summary: AliExpressBuzzerImportSummary,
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
    buzzerClassificationCount: summary.targetCategoryCount,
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
      extractedBuzzerSpecs: buzzerSpecs(item.extraction),
      persistenceOperation: item.persistenceOperation,
      status: item.status,
      issues: item.issues,
    })),
    rejections: summary.rejections,
  };
}
