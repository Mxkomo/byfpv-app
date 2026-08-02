import { getMarketCurrencyCode } from "../../lib/market/market-currency";
import {
  parseMarketCountryCode,
  type MarketCountryCode,
} from "../../lib/market/market-context";
import {
  classifyFpvProduct,
  FPV_PRODUCT_CLASSIFIER_VERSION,
  type ProductClassificationResult,
} from "../product-classification/fpv-product-classifier";
import type { ProductClassificationRepository } from "../product-classification/product-classification-types";
import { runProductIngestionWithResult } from "../product-ingestion/product-ingestion";
import type {
  ProductIngestionRepository,
  ProductIngestionSource,
  ProviderIngestionRecord,
} from "../product-ingestion/product-ingestion-types";
import {
  countExtractedSpecs,
  extractProductSpecs,
  FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
} from "../product-spec-extraction/product-spec-extractor";
import type {
  ProductSpecExtractionRepository,
  ProductSpecExtractionResult,
  SupportedProductSpecCategory,
} from "../product-spec-extraction/product-spec-types";
import { normalizeProviderMarketOfferPrice } from "../provider-market-offers/provider-market-offer-normalization";
import { recordProviderMarketOfferObservation } from "../provider-market-offers/provider-market-offer";
import type {
  ProviderMarketOfferPrice,
  ProviderMarketOfferRepository,
} from "../provider-market-offers/provider-market-offer-types";

export const MAX_ALIEXPRESS_CATEGORY_IMPORT_LIMIT = 50;

export type AliExpressCategoryImportInput = Readonly<{
  query: string;
  limit: number;
  market: MarketCountryCode;
  dryRun: boolean;
}>;

export type AliExpressCategoryImportLookupRepository = Readonly<{
  findExistingExternalProductIds(input: Readonly<{
    provider: "aliexpress";
    externalProductIds: readonly string[];
  }>): Promise<ReadonlySet<string>>;
}>;

export type AliExpressCategoryImportRepositories = Readonly<{
  productIngestion: ProductIngestionRepository;
  classification: ProductClassificationRepository;
  specExtraction: ProductSpecExtractionRepository;
  marketOffer: ProviderMarketOfferRepository;
}>;

export type AliExpressCategoryImportProfile<TAnalysis> = Readonly<{
  category: SupportedProductSpecCategory;
  displayName: string;
  classify?(record: ProviderIngestionRecord): ProductClassificationResult;
  extract?(input: Readonly<{
    record: ProviderIngestionRecord;
    classification: ProductClassificationResult;
  }>): ProductSpecExtractionResult | null;
  analyze(input: Readonly<{
    record: ProviderIngestionRecord;
    classification: ProductClassificationResult;
    extraction: ProductSpecExtractionResult | null;
  }>): TAnalysis;
}>;

export type AliExpressCategoryImportItem<TAnalysis> = {
  externalProductId: string;
  title: string | null;
  imageAvailable: boolean;
  price: ProviderMarketOfferPrice;
  affiliateUrlAvailable: boolean;
  offerScope: "listing";
  providerVariantId: null;
  classification: ProductClassificationResult;
  extraction: ProductSpecExtractionResult | null;
  analysis: TAnalysis;
  persistenceOperation: "create" | "update" | "unknown";
  providerProductId: string | null;
  sourceSnapshotId: string | null;
  status: "validated" | "persisted" | "partial";
  issues: string[];
};

export type AliExpressCategoryImportRejection = Readonly<{
  externalProductId: string | null;
  reason: string;
}>;

export type AliExpressCategoryImportSummary<TAnalysis> = Readonly<{
  dryRun: boolean;
  query: string;
  market: MarketCountryCode;
  currency: string;
  receivedCount: number;
  validCount: number;
  rejectedCount: number;
  persistedCount: number;
  createdCount: number;
  updatedCount: number;
  targetCategoryCount: number;
  unknownClassificationCount: number;
  missingAffiliateLinkCount: number;
  items: AliExpressCategoryImportItem<TAnalysis>[];
  rejections: AliExpressCategoryImportRejection[];
}>;

type PreparedItem<TAnalysis> = Readonly<{
  record: ProviderIngestionRecord;
  price: ProviderMarketOfferPrice;
  classification: ProductClassificationResult;
  extraction: ProductSpecExtractionResult | null;
  analysis: TAnalysis;
}>;

type Clock = Readonly<{ now(): Date }>;

export class AliExpressCategoryImportError extends Error {
  readonly code: "invalid-input" | "configuration" | "ingestion-failed";

  constructor(
    code: AliExpressCategoryImportError["code"],
    message: string,
  ) {
    super(message);
    this.name = "AliExpressCategoryImportError";
    this.code = code;
  }
}

export function normalizeAliExpressCategoryImportInput(
  input: AliExpressCategoryImportInput,
  displayName: string,
): AliExpressCategoryImportInput {
  const query = input.query.trim();
  const market = parseMarketCountryCode(input.market);

  if (
    !query ||
    market !== "FR" ||
    !Number.isInteger(input.limit) ||
    input.limit < 1 ||
    input.limit > MAX_ALIEXPRESS_CATEGORY_IMPORT_LIMIT
  ) {
    throw new AliExpressCategoryImportError(
      "invalid-input",
      `Paramètres d’import ${displayName} AliExpress invalides.`,
    );
  }

  return { ...input, query, market };
}

function prepareRecord<TAnalysis>({
  record,
  expectedCurrency,
  profile,
}: Readonly<{
  record: ProviderIngestionRecord;
  expectedCurrency: string;
  profile: AliExpressCategoryImportProfile<TAnalysis>;
}>): PreparedItem<TAnalysis> | AliExpressCategoryImportRejection {
  const externalProductId = record.normalized.externalProductId.trim();

  if (!externalProductId) {
    return {
      externalProductId: null,
      reason: "Produit AliExpress sans identifiant externe.",
    };
  }

  const price = normalizeProviderMarketOfferPrice(
    record.normalized.priceAmount && record.normalized.priceCurrency
      ? {
          amount: record.normalized.priceAmount,
          currency: record.normalized.priceCurrency,
        }
      : null,
  );

  if (!price) {
    return {
      externalProductId,
      reason: "Prix AliExpress absent ou invalide.",
    };
  }

  if (price.currency !== expectedCurrency) {
    return {
      externalProductId,
      reason: `Devise AliExpress inattendue (attendu: ${expectedCurrency}).`,
    };
  }

  const classification = profile.classify?.(record) ?? classifyFpvProduct({
    title: record.normalized.title,
    rawPayload: record.snapshot.rawPayload,
  });
  const extraction =
    classification.category === profile.category
      ? profile.extract?.({ record, classification }) ??
        extractProductSpecs({
          category: profile.category,
          title: record.normalized.title,
          rawPayload: record.snapshot.rawPayload,
        })
      : null;

  return {
    record,
    price,
    classification,
    extraction,
    analysis: profile.analyze({ record, classification, extraction }),
  };
}

function isPreparedItem<TAnalysis>(
  value: PreparedItem<TAnalysis> | AliExpressCategoryImportRejection,
): value is PreparedItem<TAnalysis> {
  return "record" in value;
}

function createStaticSource(input: Readonly<{
  fetchedCount: number;
  records: ProviderIngestionRecord[];
  missingAffiliateLinkCount: number;
}>): ProductIngestionSource {
  return { async fetch() { return input; } };
}

async function getExistingExternalProductIds<TAnalysis>({
  lookupRepository,
  prepared,
}: Readonly<{
  lookupRepository?: AliExpressCategoryImportLookupRepository;
  prepared: readonly PreparedItem<TAnalysis>[];
}>) {
  if (!lookupRepository || prepared.length === 0) {
    return new Set<string>();
  }

  return lookupRepository.findExistingExternalProductIds({
    provider: "aliexpress",
    externalProductIds: prepared.map(
      (item) => item.record.normalized.externalProductId,
    ),
  });
}

async function persistCommonStages<TAnalysis>({
  item,
  output,
  reference,
  repositories,
  market,
  observedAt,
}: Readonly<{
  item: PreparedItem<TAnalysis>;
  output: AliExpressCategoryImportItem<TAnalysis>;
  reference: { providerProductId: string; sourceSnapshotId: string };
  repositories: AliExpressCategoryImportRepositories;
  market: MarketCountryCode;
  observedAt: Date;
}>) {
  output.providerProductId = reference.providerProductId;
  output.sourceSnapshotId = reference.sourceSnapshotId;

  const stages: Array<{ label: string; run(): Promise<void> }> = [
    {
      label: "offre marché",
      run: async () => {
        await recordProviderMarketOfferObservation({
          repository: repositories.marketOffer,
          input: {
            providerProductId: reference.providerProductId,
            countryCode: market,
            scope: "listing",
            providerVariantId: null,
            availabilityStatus: "unknown",
            price: item.price,
            productUrl: item.record.normalized.productUrl,
            affiliateUrl: item.record.normalized.affiliateUrl,
            sourceSnapshotId: reference.sourceSnapshotId,
            observedAt,
          },
        });
      },
    },
    {
      label: "classification",
      run: async () => {
        await repositories.classification.saveClassification({
          productId: reference.providerProductId,
          result: item.classification,
          classifiedAt: observedAt,
          classifierVersion: FPV_PRODUCT_CLASSIFIER_VERSION,
        });
      },
    },
  ];

  if (item.extraction) {
    stages.push({
      label: "extraction automatique",
      run: async () => {
        if (!item.extraction) return;
        await repositories.specExtraction.saveExtraction({
          providerProductId: reference.providerProductId,
          result: item.extraction,
          extractedAt: observedAt,
          extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
        });
      },
    });
  }

  for (const stage of stages) {
    try {
      await stage.run();
    } catch {
      output.issues.push(`${stage.label} non persistée`);
    }
  }

  output.status = output.issues.length === 0 ? "persisted" : "partial";
}

export async function runAliExpressCategoryImport<TAnalysis>({
  source,
  repositories,
  lookupRepository,
  profile,
  input,
  clock = { now: () => new Date() },
}: Readonly<{
  source: ProductIngestionSource;
  repositories?: AliExpressCategoryImportRepositories;
  lookupRepository?: AliExpressCategoryImportLookupRepository;
  profile: AliExpressCategoryImportProfile<TAnalysis>;
  input: AliExpressCategoryImportInput;
  clock?: Clock;
}>): Promise<AliExpressCategoryImportSummary<TAnalysis>> {
  const normalized = normalizeAliExpressCategoryImportInput(
    input,
    profile.displayName,
  );
  const currency = getMarketCurrencyCode(normalized.market);
  const sourceResult = await source.fetch({
    keywords: normalized.query,
    limit: normalized.limit,
    shipToCountry: normalized.market,
    targetCurrency: currency,
    targetLanguage: "FR",
  });
  const preparedOrRejected = sourceResult.records.map((record) =>
    prepareRecord({ record, expectedCurrency: currency, profile }),
  );
  const prepared = preparedOrRejected.filter(isPreparedItem);
  const rejections = preparedOrRejected.filter(
    (item): item is AliExpressCategoryImportRejection => !isPreparedItem(item),
  );
  const existingExternalIds = await getExistingExternalProductIds({
    lookupRepository,
    prepared,
  });
  const items = prepared.map<AliExpressCategoryImportItem<TAnalysis>>((item) => ({
    externalProductId: item.record.normalized.externalProductId,
    title: item.record.normalized.title,
    imageAvailable: item.record.normalized.imageUrl !== null,
    price: item.price,
    affiliateUrlAvailable: item.record.normalized.affiliateUrl !== null,
    offerScope: "listing",
    providerVariantId: null,
    classification: item.classification,
    extraction: item.extraction,
    analysis: item.analysis,
    persistenceOperation: lookupRepository
      ? existingExternalIds.has(item.record.normalized.externalProductId)
        ? "update"
        : "create"
      : "unknown",
    providerProductId: null,
    sourceSnapshotId: null,
    status: "validated",
    issues: [],
  }));

  if (!normalized.dryRun && !repositories) {
    throw new AliExpressCategoryImportError(
      "configuration",
      `Repositories d’import ${profile.displayName} AliExpress manquants.`,
    );
  }

  let persistedCount = 0;

  if (!normalized.dryRun && repositories && prepared.length > 0) {
    const observedAt = clock.now();
    const execution = await runProductIngestionWithResult({
      source: createStaticSource({
        fetchedCount: sourceResult.fetchedCount,
        records: prepared.map((item) => item.record),
        missingAffiliateLinkCount: sourceResult.missingAffiliateLinkCount,
      }),
      repository: repositories.productIngestion,
      input: {
        keywords: normalized.query,
        limit: normalized.limit,
        shipToCountry: normalized.market,
        targetCurrency: currency,
        targetLanguage: "FR",
      },
      clock: { now: () => observedAt },
    });
    const referencesByExternalId = new Map(
      execution.persistedProducts.map((reference) => [
        reference.externalProductId,
        reference,
      ]),
    );

    for (let index = 0; index < prepared.length; index += 1) {
      const item = prepared[index];
      const output = items[index];
      const reference = item
        ? referencesByExternalId.get(item.record.normalized.externalProductId)
        : null;

      if (!item || !output || !reference) continue;

      await persistCommonStages({
        item,
        output,
        reference,
        repositories,
        market: normalized.market,
        observedAt,
      });

      if (output.status === "persisted") persistedCount += 1;
    }
  }

  const persistedItems = items.filter((item) => item.status === "persisted");

  return {
    dryRun: normalized.dryRun,
    query: normalized.query,
    market: normalized.market,
    currency,
    receivedCount: sourceResult.fetchedCount,
    validCount: prepared.length,
    rejectedCount:
      rejections.length +
      Math.max(0, sourceResult.fetchedCount - sourceResult.records.length),
    persistedCount,
    createdCount: persistedItems.filter(
      (item) => item.persistenceOperation === "create",
    ).length,
    updatedCount: persistedItems.filter(
      (item) => item.persistenceOperation === "update",
    ).length,
    targetCategoryCount: prepared.filter(
      (item) => item.classification.category === profile.category,
    ).length,
    unknownClassificationCount: prepared.filter(
      (item) => item.classification.category === "unknown",
    ).length,
    missingAffiliateLinkCount: sourceResult.missingAffiliateLinkCount,
    items,
    rejections,
  };
}

export function countCategoryImportExtractedSpecs(
  extraction: ProductSpecExtractionResult | null,
) {
  return extraction ? countExtractedSpecs(extraction) : 0;
}
