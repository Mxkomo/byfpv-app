import {
  parseMarketCountryCode,
  SUPPORTED_MARKETS,
  type MarketCountryCode,
} from "../../lib/market/market-context";
import { AliExpressMarketOfferIngestionError } from "./aliexpress-market-offer-ingestion-errors";
import type {
  AliExpressMarketOfferIngestionSummary,
} from "./aliexpress-market-offer-ingestion-types";

export const ALIEXPRESS_MARKET_OFFER_PERSISTENT_RUNNER_USES_REMOTE_DB = false;

export type AliExpressMarketOfferPersistentRunnerConfig =
  | {
      enabled: false;
      allowDbWrite: false;
      markets: readonly MarketCountryCode[];
      providerProductLimit: null;
      approvedOnly: true;
    }
  | {
      enabled: true;
      allowDbWrite: true;
      markets: readonly MarketCountryCode[];
      providerProductLimit: number;
      approvedOnly: boolean;
    };

export type ProviderMarketOfferCountSnapshot = {
  offerCount: number;
  observationCount: number;
};

export type AliExpressMarketOfferPersistentRunnerSafeSummary =
  AliExpressMarketOfferIngestionSummary & {
    markets: readonly MarketCountryCode[];
    providerProductLimit: number;
    approvedOnly: boolean;
    offerCountBefore: number;
    observationCountBefore: number;
    offerCountAfter: number;
    observationCountAfter: number;
  };

function canonicalMarketOrder(countryCode: MarketCountryCode) {
  return SUPPORTED_MARKETS.findIndex((market) => market.countryCode === countryCode);
}

function parseMarkets(value: unknown) {
  if (typeof value !== "string") {
    return null;
  }

  const rawMarkets = value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  if (rawMarkets.length === 0) {
    return null;
  }

  const parsedMarkets = rawMarkets.map(parseMarketCountryCode);

  if (parsedMarkets.some((market) => market === null)) {
    return null;
  }

  return Array.from(new Set(parsedMarkets as MarketCountryCode[])).sort(
    (left, right) => canonicalMarketOrder(left) - canonicalMarketOrder(right),
  );
}

function parseStrictLimit(value: unknown) {
  if (typeof value !== "string" || !/^(?:0|[1-9]\d*)$/.test(value.trim())) {
    return null;
  }

  const limit = Number(value.trim());

  return Number.isInteger(limit) && limit >= 1 && limit <= 50 ? limit : null;
}

function parseApprovedOnly(value: unknown) {
  if (value === undefined) {
    return true;
  }

  if (value === "1") {
    return true;
  }

  if (value === "0") {
    return false;
  }

  return null;
}

export function parseAliExpressMarketOfferPersistentRunnerConfig(
  environment: Record<string, string | undefined>,
): AliExpressMarketOfferPersistentRunnerConfig {
  if (environment.ALIEXPRESS_MARKET_OFFER_INGEST_RUN !== "1") {
    return {
      enabled: false,
      allowDbWrite: false,
      markets: [],
      providerProductLimit: null,
      approvedOnly: true,
    };
  }

  if (environment.ALIEXPRESS_MARKET_OFFER_INGEST_ALLOW_DB_WRITE !== "1") {
    throw new AliExpressMarketOfferIngestionError(
      "configuration",
      "DB write is not authorized for the AliExpress market offer runner.",
    );
  }

  const markets = parseMarkets(environment.ALIEXPRESS_MARKET_OFFER_INGEST_MARKETS);
  const providerProductLimit = parseStrictLimit(
    environment.ALIEXPRESS_MARKET_OFFER_INGEST_LIMIT,
  );
  const approvedOnly = parseApprovedOnly(
    environment.ALIEXPRESS_MARKET_OFFER_INGEST_APPROVED_ONLY,
  );

  if (!markets || !providerProductLimit || approvedOnly === null) {
    throw new AliExpressMarketOfferIngestionError(
      "configuration",
      "Invalid AliExpress market offer runner configuration.",
    );
  }

  return {
    enabled: true,
    allowDbWrite: true,
    markets,
    providerProductLimit,
    approvedOnly,
  };
}

export function assertAliExpressMarketOfferPersistentRunnerSucceeded(
  summary: AliExpressMarketOfferIngestionSummary,
) {
  if (summary.candidateCount < 1) {
    throw new AliExpressMarketOfferIngestionError(
      "configuration",
      "No provider product candidate found.",
    );
  }

  if (
    summary.eligibleOfferCount < 1 ||
    (summary.recordedObservationCount < 1 && summary.unchangedOfferCount < 1)
  ) {
    throw new AliExpressMarketOfferIngestionError(
      "configuration",
      "No valid market offer was persisted or recognized as unchanged.",
    );
  }
}

export function createAliExpressMarketOfferPersistentRunnerSummary({
  config,
  summary,
  before,
  after,
}: {
  config: Extract<AliExpressMarketOfferPersistentRunnerConfig, { enabled: true }>;
  summary: AliExpressMarketOfferIngestionSummary;
  before: ProviderMarketOfferCountSnapshot;
  after: ProviderMarketOfferCountSnapshot;
}): AliExpressMarketOfferPersistentRunnerSafeSummary {
  return {
    markets: config.markets,
    providerProductLimit: config.providerProductLimit,
    approvedOnly: config.approvedOnly,
    ...summary,
    offerCountBefore: before.offerCount,
    observationCountBefore: before.observationCount,
    offerCountAfter: after.offerCount,
    observationCountAfter: after.observationCount,
  };
}
