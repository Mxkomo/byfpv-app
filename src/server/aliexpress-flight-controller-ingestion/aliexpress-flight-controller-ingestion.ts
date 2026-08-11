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
import type { FlightControllerSpecs } from "../product-spec-extraction/product-spec-types";

export type AliExpressFlightControllerImportInput = AliExpressCategoryImportInput;
export type AliExpressFlightControllerImportRepositories = AliExpressCategoryImportRepositories;

/** Aucune ambiguïté de variante connue n'est modélisée pour les
 * contrôleurs de vol : une annonce AliExpress correspond en pratique à
 * un seul MCU/gyro/pattern de montage par SKU observé. */
export type AliExpressFlightControllerImportAnalysis = Readonly<
  Record<string, never>
>;
export type AliExpressFlightControllerImportSummary =
  AliExpressCategoryImportSummary<AliExpressFlightControllerImportAnalysis>;

const FLIGHT_CONTROLLER_IMPORT_PROFILE = {
  category: "flight-controller",
  displayName: "Flight Controller",
  analyze() {
    return {};
  },
} as const satisfies AliExpressCategoryImportProfile<AliExpressFlightControllerImportAnalysis>;

export function assertLocalAliExpressFlightControllerImportDatabase(
  config: ProductIngestionDatabaseConfig,
) {
  if (!isLocalProductIngestionDatabase(config)) {
    throw new AliExpressCategoryImportError(
      "configuration",
      "Import Flight Controller AliExpress refusé: DATABASE_URL doit cibler une base locale.",
    );
  }
}

export async function runAliExpressFlightControllerImport({
  source,
  repositories,
  lookupRepository,
  input,
  clock,
}: Readonly<{
  source: ProductIngestionSource;
  repositories?: AliExpressFlightControllerImportRepositories;
  lookupRepository?: AliExpressCategoryImportLookupRepository;
  input: AliExpressFlightControllerImportInput;
  clock?: Readonly<{ now(): Date }>;
}>): Promise<AliExpressFlightControllerImportSummary> {
  return runAliExpressCategoryImport({
    source,
    repositories,
    lookupRepository,
    profile: FLIGHT_CONTROLLER_IMPORT_PROFILE,
    input,
    clock,
  });
}

function flightControllerSpecs(
  extraction: AliExpressFlightControllerImportSummary["items"][number]["extraction"],
): FlightControllerSpecs {
  return extraction?.category === "flight-controller" ? extraction.specs : {};
}

export function createSafeAliExpressFlightControllerImportSummary(
  summary: AliExpressFlightControllerImportSummary,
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
    flightControllerClassificationCount: summary.targetCategoryCount,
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
      extractedFlightControllerSpecs: flightControllerSpecs(item.extraction),
      persistenceOperation: item.persistenceOperation,
      status: item.status,
      issues: item.issues,
    })),
    rejections: summary.rejections,
  };
}
