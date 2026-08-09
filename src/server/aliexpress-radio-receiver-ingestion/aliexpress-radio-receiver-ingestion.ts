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
import type { RadioReceiverSpecs } from "../product-spec-extraction/product-spec-types";

export type AliExpressRadioReceiverImportInput = AliExpressCategoryImportInput;
export type AliExpressRadioReceiverImportRepositories = AliExpressCategoryImportRepositories;

/** Aucune ambiguïté de variante connue n'est modélisée pour les récepteurs
 * radio : une annonce AliExpress correspond en pratique à un seul
 * protocole/bande par SKU observé. */
export type AliExpressRadioReceiverImportAnalysis = Readonly<Record<string, never>>;
export type AliExpressRadioReceiverImportSummary =
  AliExpressCategoryImportSummary<AliExpressRadioReceiverImportAnalysis>;

const RADIO_RECEIVER_IMPORT_PROFILE = {
  category: "radio-receiver",
  displayName: "Radio Receiver",
  analyze() {
    return {};
  },
} as const satisfies AliExpressCategoryImportProfile<AliExpressRadioReceiverImportAnalysis>;

export function assertLocalAliExpressRadioReceiverImportDatabase(
  config: ProductIngestionDatabaseConfig,
) {
  if (!isLocalProductIngestionDatabase(config)) {
    throw new AliExpressCategoryImportError(
      "configuration",
      "Import Radio Receiver AliExpress refusé: DATABASE_URL doit cibler une base locale.",
    );
  }
}

export async function runAliExpressRadioReceiverImport({
  source,
  repositories,
  lookupRepository,
  input,
  clock,
}: Readonly<{
  source: ProductIngestionSource;
  repositories?: AliExpressRadioReceiverImportRepositories;
  lookupRepository?: AliExpressCategoryImportLookupRepository;
  input: AliExpressRadioReceiverImportInput;
  clock?: Readonly<{ now(): Date }>;
}>): Promise<AliExpressRadioReceiverImportSummary> {
  return runAliExpressCategoryImport({
    source,
    repositories,
    lookupRepository,
    profile: RADIO_RECEIVER_IMPORT_PROFILE,
    input,
    clock,
  });
}

function radioReceiverSpecs(
  extraction: AliExpressRadioReceiverImportSummary["items"][number]["extraction"],
): RadioReceiverSpecs {
  return extraction?.category === "radio-receiver" ? extraction.specs : {};
}

export function createSafeAliExpressRadioReceiverImportSummary(
  summary: AliExpressRadioReceiverImportSummary,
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
    radioReceiverClassificationCount: summary.targetCategoryCount,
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
      extractedRadioReceiverSpecs: radioReceiverSpecs(item.extraction),
      persistenceOperation: item.persistenceOperation,
      status: item.status,
      issues: item.issues,
    })),
    rejections: summary.rejections,
  };
}
