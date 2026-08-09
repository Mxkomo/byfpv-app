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
import type { VideoAntennaSpecs } from "../product-spec-extraction/product-spec-types";

export type AliExpressVideoAntennaImportInput = AliExpressCategoryImportInput;
export type AliExpressVideoAntennaImportRepositories = AliExpressCategoryImportRepositories;

/** Aucune ambiguïté de variante connue n'est modélisée pour les antennes
 * vidéo : une annonce AliExpress correspond en pratique à une seule
 * polarisation/connecteur par SKU observé. */
export type AliExpressVideoAntennaImportAnalysis = Readonly<Record<string, never>>;
export type AliExpressVideoAntennaImportSummary =
  AliExpressCategoryImportSummary<AliExpressVideoAntennaImportAnalysis>;

const VIDEO_ANTENNA_IMPORT_PROFILE = {
  category: "video-antenna",
  displayName: "Video Antenna",
  analyze() {
    return {};
  },
} as const satisfies AliExpressCategoryImportProfile<AliExpressVideoAntennaImportAnalysis>;

export function assertLocalAliExpressVideoAntennaImportDatabase(
  config: ProductIngestionDatabaseConfig,
) {
  if (!isLocalProductIngestionDatabase(config)) {
    throw new AliExpressCategoryImportError(
      "configuration",
      "Import Video Antenna AliExpress refusé: DATABASE_URL doit cibler une base locale.",
    );
  }
}

export async function runAliExpressVideoAntennaImport({
  source,
  repositories,
  lookupRepository,
  input,
  clock,
}: Readonly<{
  source: ProductIngestionSource;
  repositories?: AliExpressVideoAntennaImportRepositories;
  lookupRepository?: AliExpressCategoryImportLookupRepository;
  input: AliExpressVideoAntennaImportInput;
  clock?: Readonly<{ now(): Date }>;
}>): Promise<AliExpressVideoAntennaImportSummary> {
  return runAliExpressCategoryImport({
    source,
    repositories,
    lookupRepository,
    profile: VIDEO_ANTENNA_IMPORT_PROFILE,
    input,
    clock,
  });
}

function videoAntennaSpecs(
  extraction: AliExpressVideoAntennaImportSummary["items"][number]["extraction"],
): VideoAntennaSpecs {
  return extraction?.category === "video-antenna" ? extraction.specs : {};
}

export function createSafeAliExpressVideoAntennaImportSummary(
  summary: AliExpressVideoAntennaImportSummary,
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
    videoAntennaClassificationCount: summary.targetCategoryCount,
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
      extractedVideoAntennaSpecs: videoAntennaSpecs(item.extraction),
      persistenceOperation: item.persistenceOperation,
      status: item.status,
      issues: item.issues,
    })),
    rejections: summary.rejections,
  };
}
