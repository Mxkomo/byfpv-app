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
import type { EscSpecs } from "../product-spec-extraction/product-spec-types";

export type AliExpressEscImportInput = AliExpressCategoryImportInput;
export type AliExpressEscImportRepositories = AliExpressCategoryImportRepositories;

/** Aucune ambiguïté de variante connue n'est modélisée pour les ESC :
 * une annonce AliExpress correspond en pratique à un seul calibre de
 * courant/pattern de montage par SKU observé. */
export type AliExpressEscImportAnalysis = Readonly<Record<string, never>>;
export type AliExpressEscImportSummary =
  AliExpressCategoryImportSummary<AliExpressEscImportAnalysis>;

const ESC_IMPORT_PROFILE = {
  category: "esc",
  displayName: "ESC",
  analyze() {
    return {};
  },
} as const satisfies AliExpressCategoryImportProfile<AliExpressEscImportAnalysis>;

export function assertLocalAliExpressEscImportDatabase(
  config: ProductIngestionDatabaseConfig,
) {
  if (!isLocalProductIngestionDatabase(config)) {
    throw new AliExpressCategoryImportError(
      "configuration",
      "Import ESC AliExpress refusé: DATABASE_URL doit cibler une base locale.",
    );
  }
}

export async function runAliExpressEscImport({
  source,
  repositories,
  lookupRepository,
  input,
  clock,
}: Readonly<{
  source: ProductIngestionSource;
  repositories?: AliExpressEscImportRepositories;
  lookupRepository?: AliExpressCategoryImportLookupRepository;
  input: AliExpressEscImportInput;
  clock?: Readonly<{ now(): Date }>;
}>): Promise<AliExpressEscImportSummary> {
  return runAliExpressCategoryImport({
    source,
    repositories,
    lookupRepository,
    profile: ESC_IMPORT_PROFILE,
    input,
    clock,
  });
}

function escSpecs(
  extraction: AliExpressEscImportSummary["items"][number]["extraction"],
): EscSpecs {
  return extraction?.category === "esc" ? extraction.specs : {};
}

export function createSafeAliExpressEscImportSummary(
  summary: AliExpressEscImportSummary,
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
    escClassificationCount: summary.targetCategoryCount,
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
      extractedEscSpecs: escSpecs(item.extraction),
      persistenceOperation: item.persistenceOperation,
      status: item.status,
      issues: item.issues,
    })),
    rejections: summary.rejections,
  };
}
