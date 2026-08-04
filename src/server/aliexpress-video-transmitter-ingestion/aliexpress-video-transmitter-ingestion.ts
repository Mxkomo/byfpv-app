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
import type { VideoTransmitterSpecs } from "../product-spec-extraction/product-spec-types";

export type AliExpressVideoTransmitterImportInput = AliExpressCategoryImportInput;
export type AliExpressVideoTransmitterImportRepositories = AliExpressCategoryImportRepositories;

/** Aucune ambiguïté de variante connue n'est modélisée pour les émetteurs
 * vidéo : une annonce AliExpress correspond en pratique à un seul
 * système/bande vidéo par SKU observé. */
export type AliExpressVideoTransmitterImportAnalysis = Readonly<Record<string, never>>;
export type AliExpressVideoTransmitterImportSummary =
  AliExpressCategoryImportSummary<AliExpressVideoTransmitterImportAnalysis>;

const VIDEO_TRANSMITTER_IMPORT_PROFILE = {
  category: "video-transmitter",
  displayName: "Video Transmitter",
  analyze() {
    return {};
  },
} as const satisfies AliExpressCategoryImportProfile<AliExpressVideoTransmitterImportAnalysis>;

export function assertLocalAliExpressVideoTransmitterImportDatabase(
  config: ProductIngestionDatabaseConfig,
) {
  if (!isLocalProductIngestionDatabase(config)) {
    throw new AliExpressCategoryImportError(
      "configuration",
      "Import Video Transmitter AliExpress refusé: DATABASE_URL doit cibler une base locale.",
    );
  }
}

export async function runAliExpressVideoTransmitterImport({
  source,
  repositories,
  lookupRepository,
  input,
  clock,
}: Readonly<{
  source: ProductIngestionSource;
  repositories?: AliExpressVideoTransmitterImportRepositories;
  lookupRepository?: AliExpressCategoryImportLookupRepository;
  input: AliExpressVideoTransmitterImportInput;
  clock?: Readonly<{ now(): Date }>;
}>): Promise<AliExpressVideoTransmitterImportSummary> {
  return runAliExpressCategoryImport({
    source,
    repositories,
    lookupRepository,
    profile: VIDEO_TRANSMITTER_IMPORT_PROFILE,
    input,
    clock,
  });
}

function videoTransmitterSpecs(
  extraction: AliExpressVideoTransmitterImportSummary["items"][number]["extraction"],
): VideoTransmitterSpecs {
  return extraction?.category === "video-transmitter" ? extraction.specs : {};
}

export function createSafeAliExpressVideoTransmitterImportSummary(
  summary: AliExpressVideoTransmitterImportSummary,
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
    videoTransmitterClassificationCount: summary.targetCategoryCount,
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
      extractedVideoTransmitterSpecs: videoTransmitterSpecs(item.extraction),
      persistenceOperation: item.persistenceOperation,
      status: item.status,
      issues: item.issues,
    })),
    rejections: summary.rejections,
  };
}
