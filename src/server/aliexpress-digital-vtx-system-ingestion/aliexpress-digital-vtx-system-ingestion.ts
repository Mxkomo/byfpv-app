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
import type { ProductClassificationResult } from "../product-classification/fpv-product-classifier";
import type { DigitalVtxSystemSpecs } from "../product-spec-extraction/product-spec-types";

export type AliExpressDigitalVtxSystemImportInput = AliExpressCategoryImportInput;
export type AliExpressDigitalVtxSystemImportRepositories = AliExpressCategoryImportRepositories;

/** No variant ambiguity is modeled: digital-vtx-system has no automatic
 * classifier or spec extraction (proprietary kits, exact-ID import only —
 * see DIGITAL_VTX_SYSTEM_PUBLICATION_CONFIG), so there is nothing to
 * analyze beyond what a human confirms in Review. */
export type AliExpressDigitalVtxSystemImportAnalysis = Readonly<Record<string, never>>;
export type AliExpressDigitalVtxSystemImportSummary =
  AliExpressCategoryImportSummary<AliExpressDigitalVtxSystemImportAnalysis>;

/** Exact-ID import always targets one specific, already human-identified
 * product — unlike free-text search categories, there is no shared
 * title-keyword classifier for this category to fall back on, so
 * classification here simply confirms what the operator already knows. */
function classifyAsDigitalVtxSystem(): ProductClassificationResult {
  return {
    category: "digital-vtx-system",
    confidence: "high",
    score: 100,
    reasons: [
      {
        code: "digital_vtx_system.exact_id_import",
        weight: 100,
        evidence: "Import par ID exact confirmé manuellement comme digital-vtx-system.",
      },
    ],
  };
}

const DIGITAL_VTX_SYSTEM_IMPORT_PROFILE = {
  category: "digital-vtx-system",
  displayName: "Digital VTX System",
  classify: classifyAsDigitalVtxSystem,
  analyze() {
    return {};
  },
} as const satisfies AliExpressCategoryImportProfile<AliExpressDigitalVtxSystemImportAnalysis>;

export function assertLocalAliExpressDigitalVtxSystemImportDatabase(
  config: ProductIngestionDatabaseConfig,
) {
  if (!isLocalProductIngestionDatabase(config)) {
    throw new AliExpressCategoryImportError(
      "configuration",
      "Import Digital VTX System AliExpress refusé: DATABASE_URL doit cibler une base locale.",
    );
  }
}

export async function runAliExpressDigitalVtxSystemImport({
  source,
  repositories,
  lookupRepository,
  input,
  clock,
}: Readonly<{
  source: ProductIngestionSource;
  repositories?: AliExpressDigitalVtxSystemImportRepositories;
  lookupRepository?: AliExpressCategoryImportLookupRepository;
  input: AliExpressDigitalVtxSystemImportInput;
  clock?: Readonly<{ now(): Date }>;
}>): Promise<AliExpressDigitalVtxSystemImportSummary> {
  return runAliExpressCategoryImport({
    source,
    repositories,
    lookupRepository,
    profile: DIGITAL_VTX_SYSTEM_IMPORT_PROFILE,
    input,
    clock,
  });
}

function digitalVtxSystemSpecs(
  extraction: AliExpressDigitalVtxSystemImportSummary["items"][number]["extraction"],
): DigitalVtxSystemSpecs {
  return extraction?.category === "digital-vtx-system" ? extraction.specs : {};
}

export function createSafeAliExpressDigitalVtxSystemImportSummary(
  summary: AliExpressDigitalVtxSystemImportSummary,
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
    digitalVtxSystemClassificationCount: summary.targetCategoryCount,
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
      extractedDigitalVtxSystemSpecs: digitalVtxSystemSpecs(item.extraction),
      persistenceOperation: item.persistenceOperation,
      status: item.status,
      issues: item.issues,
    })),
    rejections: summary.rejections,
  };
}
