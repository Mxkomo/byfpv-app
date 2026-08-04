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
import type { FpvCameraSpecs } from "../product-spec-extraction/product-spec-types";

export type AliExpressFpvCameraImportInput = AliExpressCategoryImportInput;
export type AliExpressFpvCameraImportRepositories = AliExpressCategoryImportRepositories;

/** Aucune ambiguïté de variante connue n'est modélisée pour les caméras FPV :
 * une annonce AliExpress correspond en pratique à un seul format/système
 * vidéo par SKU observé. */
export type AliExpressFpvCameraImportAnalysis = Readonly<Record<string, never>>;
export type AliExpressFpvCameraImportSummary =
  AliExpressCategoryImportSummary<AliExpressFpvCameraImportAnalysis>;

const FPV_CAMERA_IMPORT_PROFILE = {
  category: "fpv-camera",
  displayName: "FPV Camera",
  analyze() {
    return {};
  },
} as const satisfies AliExpressCategoryImportProfile<AliExpressFpvCameraImportAnalysis>;

export function assertLocalAliExpressFpvCameraImportDatabase(
  config: ProductIngestionDatabaseConfig,
) {
  if (!isLocalProductIngestionDatabase(config)) {
    throw new AliExpressCategoryImportError(
      "configuration",
      "Import FPV Camera AliExpress refusé: DATABASE_URL doit cibler une base locale.",
    );
  }
}

export async function runAliExpressFpvCameraImport({
  source,
  repositories,
  lookupRepository,
  input,
  clock,
}: Readonly<{
  source: ProductIngestionSource;
  repositories?: AliExpressFpvCameraImportRepositories;
  lookupRepository?: AliExpressCategoryImportLookupRepository;
  input: AliExpressFpvCameraImportInput;
  clock?: Readonly<{ now(): Date }>;
}>): Promise<AliExpressFpvCameraImportSummary> {
  return runAliExpressCategoryImport({
    source,
    repositories,
    lookupRepository,
    profile: FPV_CAMERA_IMPORT_PROFILE,
    input,
    clock,
  });
}

function fpvCameraSpecs(
  extraction: AliExpressFpvCameraImportSummary["items"][number]["extraction"],
): FpvCameraSpecs {
  return extraction?.category === "fpv-camera" ? extraction.specs : {};
}

export function createSafeAliExpressFpvCameraImportSummary(
  summary: AliExpressFpvCameraImportSummary,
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
    fpvCameraClassificationCount: summary.targetCategoryCount,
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
      extractedFpvCameraSpecs: fpvCameraSpecs(item.extraction),
      persistenceOperation: item.persistenceOperation,
      status: item.status,
      issues: item.issues,
    })),
    rejections: summary.rejections,
  };
}
