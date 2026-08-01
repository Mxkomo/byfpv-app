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
import {
  runProductIngestionWithResult,
} from "../product-ingestion/product-ingestion";
import type {
  ProductIngestionRepository,
  ProductIngestionSource,
  ProviderIngestionRecord,
} from "../product-ingestion/product-ingestion-types";
import {
  countExtractedSpecs,
  extractProductSpecs,
} from "../product-spec-extraction/product-spec-extractor";
import type {
  ProductSpecExtractionResult,
} from "../product-spec-extraction/product-spec-types";
import { saveProviderProductMotorStructuredSpecSourceFromExtraction } from "../provider-product-structured-spec-source/provider-product-structured-spec-source";
import type { ProviderProductStructuredSpecSourceRepository } from "../provider-product-structured-spec-source/provider-product-structured-spec-source-types";
import {
  normalizeProviderMarketOfferPrice,
} from "../provider-market-offers/provider-market-offer-normalization";
import {
  recordProviderMarketOfferObservation,
} from "../provider-market-offers/provider-market-offer";
import type {
  ProviderMarketOfferRepository,
  ProviderMarketOfferPrice,
} from "../provider-market-offers/provider-market-offer-types";
import {
  analyzeMotorProviderVariants,
  isMotorVariantResolutionPublishable,
  MOTOR_VARIANT_ANALYZER_VERSION,
  shouldPreserveManualMotorVariantResolution,
  type MotorVariantAnalysis,
} from "../provider-product-variants/motor-variant-resolution";
import type { ProviderProductVariantResolutionRepository } from "../provider-product-variants/provider-product-variant-types";

const MAX_ALIEXPRESS_MOTOR_IMPORT_LIMIT = 50;

export type AliExpressMotorImportInput = {
  query: string;
  limit: number;
  market: MarketCountryCode;
  dryRun: boolean;
};

export type AliExpressMotorImportItem = {
  externalProductId: string;
  title: string | null;
  price: ProviderMarketOfferPrice;
  affiliateUrlAvailable: boolean;
  classification: ProductClassificationResult;
  extraction: ProductSpecExtractionResult | null;
  variantResolution: MotorVariantAnalysis | null;
  providerProductId: string | null;
  sourceSnapshotId: string | null;
  status: "validated" | "persisted" | "partial";
  issues: string[];
};

export type AliExpressMotorImportRejection = {
  externalProductId: string | null;
  reason: string;
};

export type AliExpressMotorImportSummary = {
  dryRun: boolean;
  query: string;
  market: MarketCountryCode;
  currency: string;
  receivedCount: number;
  validCount: number;
  rejectedCount: number;
  persistedCount: number;
  motorClassificationCount: number;
  unknownClassificationCount: number;
  missingAffiliateLinkCount: number;
  items: AliExpressMotorImportItem[];
  rejections: AliExpressMotorImportRejection[];
};

type AliExpressMotorImportClock = {
  now(): Date;
};

type PreparedItem = {
  record: ProviderIngestionRecord;
  price: ProviderMarketOfferPrice;
  classification: ProductClassificationResult;
  extraction: ProductSpecExtractionResult | null;
  variantResolution: MotorVariantAnalysis | null;
};

export type AliExpressMotorImportRepositories = {
  productIngestion: ProductIngestionRepository;
  classification: ProductClassificationRepository;
  structuredSpecSource: ProviderProductStructuredSpecSourceRepository;
  marketOffer: ProviderMarketOfferRepository;
  variantResolution: ProviderProductVariantResolutionRepository;
};

export class AliExpressMotorImportError extends Error {
  readonly code: "invalid-input" | "configuration" | "ingestion-failed";

  constructor(
    code: AliExpressMotorImportError["code"],
    message: string,
  ) {
    super(message);
    this.name = "AliExpressMotorImportError";
    this.code = code;
  }
}

export function normalizeAliExpressMotorImportInput(
  input: AliExpressMotorImportInput,
): AliExpressMotorImportInput {
  const query = input.query.trim();
  const market = parseMarketCountryCode(input.market);

  if (
    !query ||
    !market ||
    market !== "FR" ||
    !Number.isInteger(input.limit) ||
    input.limit < 1 ||
    input.limit > MAX_ALIEXPRESS_MOTOR_IMPORT_LIMIT
  ) {
    throw new AliExpressMotorImportError(
      "invalid-input",
      "Paramètres d’import Motor AliExpress invalides.",
    );
  }

  return {
    query,
    limit: input.limit,
    market,
    dryRun: input.dryRun,
  };
}

function prepareRecord(
  record: ProviderIngestionRecord,
  expectedCurrency: string,
): PreparedItem | AliExpressMotorImportRejection {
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

  const classification = classifyFpvProduct({
    title: record.normalized.title,
    rawPayload: record.snapshot.rawPayload,
  });
  const extraction =
    classification.category === "motor"
      ? extractProductSpecs({
          category: "motor",
          title: record.normalized.title,
          rawPayload: record.snapshot.rawPayload,
        })
      : null;
  const variantResolution =
    classification.category === "motor"
      ? analyzeMotorProviderVariants({
          category: classification.category,
          title: record.normalized.title,
        })
      : null;

  return {
    record,
    price,
    classification,
    extraction,
    variantResolution,
  };
}

function isPreparedItem(
  value: PreparedItem | AliExpressMotorImportRejection,
): value is PreparedItem {
  return "record" in value;
}

function createItem(item: PreparedItem): AliExpressMotorImportItem {
  return {
    externalProductId: item.record.normalized.externalProductId,
    title: item.record.normalized.title,
    price: item.price,
    affiliateUrlAvailable: item.record.normalized.affiliateUrl !== null,
    classification: item.classification,
    extraction: item.extraction,
    variantResolution: item.variantResolution,
    providerProductId: null,
    sourceSnapshotId: null,
    status: "validated",
    issues: [],
  };
}

function createStaticSource(input: {
  fetchedCount: number;
  records: ProviderIngestionRecord[];
  missingAffiliateLinkCount: number;
}): ProductIngestionSource {
  return {
    async fetch() {
      return input;
    },
  };
}

async function persistPreparedItem({
  item,
  output,
  reference,
  repositories,
  market,
  observedAt,
}: {
  item: PreparedItem;
  output: AliExpressMotorImportItem;
  reference: {
    providerProductId: string;
    sourceSnapshotId: string;
  };
  repositories: AliExpressMotorImportRepositories;
  market: MarketCountryCode;
  observedAt: Date;
}) {
  output.providerProductId = reference.providerProductId;
  output.sourceSnapshotId = reference.sourceSnapshotId;

  const stages: Array<{
    label: string;
    run(): Promise<void>;
  }> = [
    {
      label: "offre marché",
      async run() {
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
      async run() {
        await repositories.classification.saveClassification({
          productId: reference.providerProductId,
          result: item.classification,
          classifiedAt: observedAt,
          classifierVersion: FPV_PRODUCT_CLASSIFIER_VERSION,
        });
      },
    },
  ];

  if (item.variantResolution) {
    stages.push({
      label: "résolution de variante",
      async run() {
        if (!item.variantResolution) {
          return;
        }

        const currentResolution =
          await repositories.variantResolution.getResolution(
            reference.providerProductId,
          );

        if (shouldPreserveManualMotorVariantResolution(currentResolution)) {
          return;
        }

        await repositories.variantResolution.saveResolution({
          providerProductId: reference.providerProductId,
          status: item.variantResolution.status,
          candidates: item.variantResolution.candidates,
          resolvedVariantId: null,
          resolvedCandidate: null,
          sourceSnapshotId: reference.sourceSnapshotId,
          analyzerVersion: MOTOR_VARIANT_ANALYZER_VERSION,
          observedAt,
        });
      },
    });
  }

  if (
    item.extraction?.category === "motor" &&
    item.variantResolution &&
    isMotorVariantResolutionPublishable(item.variantResolution.status)
  ) {
    stages.push({
      label: "source structurée Motor",
      async run() {
        if (item.extraction?.category !== "motor") {
          return;
        }

        await saveProviderProductMotorStructuredSpecSourceFromExtraction({
          repository: repositories.structuredSpecSource,
          providerProductId: reference.providerProductId,
          sourceSnapshotId: reference.sourceSnapshotId,
          specs: item.extraction.specs,
          clock: { now: () => observedAt },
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

export async function runAliExpressMotorImport({
  source,
  repositories,
  input,
  clock = { now: () => new Date() },
}: {
  source: ProductIngestionSource;
  repositories?: AliExpressMotorImportRepositories;
  input: AliExpressMotorImportInput;
  clock?: AliExpressMotorImportClock;
}): Promise<AliExpressMotorImportSummary> {
  const normalized = normalizeAliExpressMotorImportInput(input);
  const currency = getMarketCurrencyCode(normalized.market);
  const sourceResult = await source.fetch({
    keywords: normalized.query,
    limit: normalized.limit,
    shipToCountry: normalized.market,
    targetCurrency: currency,
    targetLanguage: "FR",
  });
  const preparedOrRejected = sourceResult.records.map((record) =>
    prepareRecord(record, currency),
  );
  const prepared = preparedOrRejected.filter(isPreparedItem);
  const rejections = preparedOrRejected.filter(
    (item): item is AliExpressMotorImportRejection => !isPreparedItem(item),
  );
  const items = prepared.map(createItem);

  if (!normalized.dryRun && !repositories) {
    throw new AliExpressMotorImportError(
      "configuration",
      "Repositories d’import Motor AliExpress manquants.",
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

      if (!item || !output || !reference) {
        continue;
      }

      await persistPreparedItem({
        item,
        output,
        reference,
        repositories,
        market: normalized.market,
        observedAt,
      });

      if (output.status === "persisted") {
        persistedCount += 1;
      }
    }
  }

  return {
    dryRun: normalized.dryRun,
    query: normalized.query,
    market: normalized.market,
    currency,
    receivedCount: sourceResult.fetchedCount,
    validCount: prepared.length,
    rejectedCount:
      rejections.length + Math.max(0, sourceResult.fetchedCount - sourceResult.records.length),
    persistedCount,
    motorClassificationCount: prepared.filter(
      (item) => item.classification.category === "motor",
    ).length,
    unknownClassificationCount: prepared.filter(
      (item) => item.classification.category === "unknown",
    ).length,
    missingAffiliateLinkCount: sourceResult.missingAffiliateLinkCount,
    items,
    rejections,
  };
}

export function createSafeAliExpressMotorImportSummary(
  summary: AliExpressMotorImportSummary,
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
    motorClassificationCount: summary.motorClassificationCount,
    unknownClassificationCount: summary.unknownClassificationCount,
    missingAffiliateLinkCount: summary.missingAffiliateLinkCount,
    products: summary.items.map((item) => ({
      externalProductId: item.externalProductId,
      price: item.price,
      classificationCategory: item.classification.category,
      classificationConfidence: item.classification.confidence,
      extractedSpecCount: item.extraction
        ? countExtractedSpecs(item.extraction)
        : 0,
      variantResolutionStatus: item.variantResolution?.status ?? "not-required",
      detectedMotorVariants: item.variantResolution?.candidates ?? [],
      affiliateUrlAvailable: item.affiliateUrlAvailable,
      status: item.status,
      issues: item.issues,
    })),
    rejections: summary.rejections,
  };
}
