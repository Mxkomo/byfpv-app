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
import type { PropellerSpecs } from "../product-spec-extraction/product-spec-types";

export type AliExpressPropellerImportInput = AliExpressCategoryImportInput;
export type AliExpressPropellerImportRepositories = AliExpressCategoryImportRepositories;

/** Aucune ambiguïté de variante connue n'est modélisée pour les hélices :
 * contrairement au Frame (formats multiples) ou au FC+ESC stack (courants
 * ESC multiples), une annonce hélice AliExpress correspond en pratique à un
 * seul diamètre/pas/nombre de pales par SKU observé. */
export type AliExpressPropellerImportAnalysis = Readonly<Record<string, never>>;
export type AliExpressPropellerImportSummary =
  AliExpressCategoryImportSummary<AliExpressPropellerImportAnalysis>;

const PROPELLER_IMPORT_PROFILE = {
  category: "propeller",
  displayName: "Propeller",
  analyze() {
    return {};
  },
} as const satisfies AliExpressCategoryImportProfile<AliExpressPropellerImportAnalysis>;

export function assertLocalAliExpressPropellerImportDatabase(
  config: ProductIngestionDatabaseConfig,
) {
  if (!isLocalProductIngestionDatabase(config)) {
    throw new AliExpressCategoryImportError(
      "configuration",
      "Import Propeller AliExpress refusé: DATABASE_URL doit cibler une base locale.",
    );
  }
}

export async function runAliExpressPropellerImport({
  source,
  repositories,
  lookupRepository,
  input,
  clock,
}: Readonly<{
  source: ProductIngestionSource;
  repositories?: AliExpressPropellerImportRepositories;
  lookupRepository?: AliExpressCategoryImportLookupRepository;
  input: AliExpressPropellerImportInput;
  clock?: Readonly<{ now(): Date }>;
}>): Promise<AliExpressPropellerImportSummary> {
  return runAliExpressCategoryImport({
    source,
    repositories,
    lookupRepository,
    profile: PROPELLER_IMPORT_PROFILE,
    input,
    clock,
  });
}

function propellerSpecs(
  extraction: AliExpressPropellerImportSummary["items"][number]["extraction"],
): PropellerSpecs {
  return extraction?.category === "propeller" ? extraction.specs : {};
}

export function createSafeAliExpressPropellerImportSummary(
  summary: AliExpressPropellerImportSummary,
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
    propellerClassificationCount: summary.targetCategoryCount,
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
      extractedPropellerSpecs: propellerSpecs(item.extraction),
      persistenceOperation: item.persistenceOperation,
      status: item.status,
      issues: item.issues,
    })),
    rejections: summary.rejections,
  };
}
