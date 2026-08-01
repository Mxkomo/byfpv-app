import { getMarketCurrencyCode } from "../../lib/market/market-currency";
import {
  parseMarketCountryCode,
  SUPPORTED_MARKETS,
  type MarketCountryCode,
} from "../../lib/market/market-context";
import { normalizeProviderProductHttpUrl } from "../provider-product-review/provider-product-review-media";
import {
  getCurrentProviderMarketOffer,
  recordProviderMarketOfferObservation,
} from "../provider-market-offers/provider-market-offer";
import {
  normalizeProviderMarketOfferPrice,
} from "../provider-market-offers/provider-market-offer-normalization";
import type {
  ProviderMarketOfferPrice,
  ProviderMarketOfferRepository,
} from "../provider-market-offers/provider-market-offer-types";
import { AliExpressMarketOfferIngestionError } from "./aliexpress-market-offer-ingestion-errors";
import type {
  AliExpressMarketOfferIngestionClient,
  AliExpressMarketOfferIngestionRepository,
  AliExpressMarketOfferIngestionSummary,
  NormalizedRunAliExpressMarketOfferIngestionInput,
  ProviderMarketOfferRefreshCandidate,
  RunAliExpressMarketOfferIngestionInput,
} from "./aliexpress-market-offer-ingestion-types";

const MAX_MARKET_OFFER_INGESTION_PROVIDER_PRODUCTS = 50;

export const ALIEXPRESS_MARKET_OFFER_INGESTION_SMOKE_USES_REMOTE_DB = false;

export function isAliExpressMarketOfferIngestionSmokeEnabled(
  environment: Record<string, string | undefined>,
) {
  return (
    environment.ALIEXPRESS_MARKET_OFFER_INGEST_SMOKE === "1" &&
    environment.ALIEXPRESS_MARKET_OFFER_INGEST_ALLOW_DB_WRITE === "1"
  );
}

type EligibleOffer = {
  candidate: ProviderMarketOfferRefreshCandidate;
  market: MarketCountryCode;
  price: ProviderMarketOfferPrice;
  productUrl: string | null;
};

type EligibleOfferWithLinks = EligibleOffer & {
  affiliateUrl: string | null;
};

type Clock = {
  now(): Date;
};

function createEmptySummary(): AliExpressMarketOfferIngestionSummary {
  return {
    candidateCount: 0,
    marketCount: 0,
    attemptedDetailCount: 0,
    detailSuccessCount: 0,
    detailFailureCount: 0,
    productIdMismatchCount: 0,
    missingPriceCount: 0,
    currencyMismatchCount: 0,
    eligibleOfferCount: 0,
    affiliateLinkRequestedCount: 0,
    affiliateLinkResolvedCount: 0,
    affiliateLinkFailureCount: 0,
    recordedObservationCount: 0,
    createdOfferCount: 0,
    changedOfferCount: 0,
    unchangedOfferCount: 0,
    persistenceFailureCount: 0,
  };
}

function canonicalMarketOrder(countryCode: MarketCountryCode) {
  return SUPPORTED_MARKETS.findIndex((market) => market.countryCode === countryCode);
}

export function normalizeAliExpressMarketOfferIngestionInput(
  input: RunAliExpressMarketOfferIngestionInput,
): NormalizedRunAliExpressMarketOfferIngestionInput {
  const providerProductLimit = input.providerProductLimit;

  if (
    !Number.isInteger(providerProductLimit) ||
    providerProductLimit < 1 ||
    providerProductLimit > MAX_MARKET_OFFER_INGESTION_PROVIDER_PRODUCTS
  ) {
    throw new AliExpressMarketOfferIngestionError(
      "invalid-input",
      "Limite d’ingestion d’offre marché invalide.",
    );
  }

  const markets = input.markets.map(parseMarketCountryCode);

  if (markets.length === 0 || markets.some((market) => market === null)) {
    throw new AliExpressMarketOfferIngestionError(
      "invalid-input",
      "Marchés d’ingestion d’offre marché invalides.",
    );
  }

  const dedupedMarkets = Array.from(new Set(markets as MarketCountryCode[])).sort(
    (left, right) => canonicalMarketOrder(left) - canonicalMarketOrder(right),
  );

  if (dedupedMarkets.length > SUPPORTED_MARKETS.length) {
    throw new AliExpressMarketOfferIngestionError(
      "invalid-input",
      "Nombre de marchés d’ingestion d’offre marché invalide.",
    );
  }

  return {
    markets: dedupedMarkets,
    providerProductLimit,
    approvedOnly: input.approvedOnly ?? true,
  };
}

function getNormalizedFreshPrice({
  amount,
  currency,
}: {
  amount: string | null;
  currency: string | null;
}) {
  if (!amount || !currency) {
    return null;
  }

  return normalizeProviderMarketOfferPrice({
    amount,
    currency,
  });
}

function mapAffiliateLinksBySourceUrl(links: Array<{
  sourceUrl: string;
  affiliateUrl: string;
}>) {
  const map = new Map<string, string>();

  for (const link of links) {
    const sourceUrl = normalizeProviderProductHttpUrl(link.sourceUrl);
    const affiliateUrl = normalizeProviderProductHttpUrl(link.affiliateUrl);

    if (sourceUrl && affiliateUrl && !map.has(sourceUrl)) {
      map.set(sourceUrl, affiliateUrl);
    }
  }

  return map;
}

async function resolveAffiliateLinksByMarket({
  client,
  eligibleOffers,
  summary,
}: {
  client: AliExpressMarketOfferIngestionClient;
  eligibleOffers: EligibleOffer[];
  summary: AliExpressMarketOfferIngestionSummary;
}) {
  const affiliateLinksByMarket = new Map<MarketCountryCode, Map<string, string>>();

  for (const market of SUPPORTED_MARKETS.map((item) => item.countryCode)) {
    const sourceUrls = Array.from(
      new Set(
        eligibleOffers
          .filter((offer) => offer.market === market)
          .map((offer) => offer.productUrl)
          .filter((url): url is string => url !== null),
      ),
    );

    if (sourceUrls.length === 0) {
      continue;
    }

    summary.affiliateLinkRequestedCount += sourceUrls.length;

    try {
      const scopedLinks = await client.generateAffiliateLinksForMarket({
        sourceUrls,
        marketContext: {
          countryCode: market,
        },
      });
      const linkMap = mapAffiliateLinksBySourceUrl(scopedLinks.result);

      summary.affiliateLinkResolvedCount += linkMap.size;
      affiliateLinksByMarket.set(market, linkMap);
    } catch {
      summary.affiliateLinkFailureCount += sourceUrls.length;
    }
  }

  return affiliateLinksByMarket;
}

async function mergeUrlsWithCurrentOffer({
  marketOfferRepository,
  offer,
  affiliateLinksByMarket,
}: {
  marketOfferRepository: ProviderMarketOfferRepository;
  offer: EligibleOffer;
  affiliateLinksByMarket: Map<MarketCountryCode, Map<string, string>>;
}): Promise<EligibleOfferWithLinks> {
  const currentOffer = await getCurrentProviderMarketOffer({
    repository: marketOfferRepository,
    providerProductId: offer.candidate.providerProductId,
    countryCode: offer.market,
    target: { scope: "listing", providerVariantId: null },
  });
  const affiliateUrl = offer.productUrl
    ? affiliateLinksByMarket.get(offer.market)?.get(offer.productUrl) ?? null
    : null;

  return {
    ...offer,
    productUrl: offer.productUrl ?? currentOffer?.productUrl ?? null,
    affiliateUrl: affiliateUrl ?? currentOffer?.affiliateUrl ?? null,
  };
}

export async function runAliExpressMarketOfferIngestionBatch({
  ingestionRepository,
  marketOfferRepository,
  client,
  input,
  clock = { now: () => new Date() },
}: {
  ingestionRepository: AliExpressMarketOfferIngestionRepository;
  marketOfferRepository: ProviderMarketOfferRepository;
  client: AliExpressMarketOfferIngestionClient;
  input: RunAliExpressMarketOfferIngestionInput;
  clock?: Clock;
}): Promise<AliExpressMarketOfferIngestionSummary> {
  const normalizedInput = normalizeAliExpressMarketOfferIngestionInput(input);
  const summary = createEmptySummary();
  const candidates =
    await ingestionRepository.listProviderMarketOfferRefreshCandidates({
      limit: normalizedInput.providerProductLimit,
      approvedOnly: normalizedInput.approvedOnly,
    });
  const eligibleOffers: EligibleOffer[] = [];

  summary.candidateCount = candidates.length;
  summary.marketCount = normalizedInput.markets.length;

  for (const market of normalizedInput.markets) {
    const requestedCurrency = getMarketCurrencyCode(market);

    for (const candidate of candidates) {
      summary.attemptedDetailCount += 1;

      try {
        const scopedDetail = await client.getProductDetailForMarket({
          productId: candidate.externalProductId,
          marketContext: {
            countryCode: market,
          },
        });
        const detail = scopedDetail.result;

        summary.detailSuccessCount += 1;

        if (detail.externalId !== candidate.externalProductId) {
          summary.productIdMismatchCount += 1;
          continue;
        }

        const price = detail.price
          ? getNormalizedFreshPrice(detail.price)
          : null;

        if (!price) {
          summary.missingPriceCount += 1;
          continue;
        }

        if (price.currency !== requestedCurrency) {
          summary.currencyMismatchCount += 1;
          continue;
        }

        eligibleOffers.push({
          candidate,
          market,
          price,
          productUrl: normalizeProviderProductHttpUrl(detail.productUrl),
        });
        summary.eligibleOfferCount += 1;
      } catch {
        summary.detailFailureCount += 1;
      }
    }
  }

  const affiliateLinksByMarket = await resolveAffiliateLinksByMarket({
    client,
    eligibleOffers,
    summary,
  });
  const observedAt = clock.now();

  if (!Number.isFinite(observedAt.getTime())) {
    throw new AliExpressMarketOfferIngestionError(
      "invalid-input",
      "Horloge d’ingestion d’offre marché invalide.",
    );
  }

  for (const offer of eligibleOffers) {
    try {
      const mergedOffer = await mergeUrlsWithCurrentOffer({
        marketOfferRepository,
        offer,
        affiliateLinksByMarket,
      });
      const result = await recordProviderMarketOfferObservation({
        repository: marketOfferRepository,
        input: {
          providerProductId: mergedOffer.candidate.providerProductId,
          countryCode: mergedOffer.market,
          scope: "listing",
          providerVariantId: null,
          availabilityStatus: "unknown",
          price: mergedOffer.price,
          productUrl: mergedOffer.productUrl,
          affiliateUrl: mergedOffer.affiliateUrl,
          sourceSnapshotId: null,
          observedAt,
        },
      });

      if (result.observationId) {
        summary.recordedObservationCount += 1;
      }

      if (result.created) {
        summary.createdOfferCount += 1;
      }

      if (result.changed) {
        summary.changedOfferCount += 1;
      } else {
        summary.unchangedOfferCount += 1;
      }
    } catch {
      summary.persistenceFailureCount += 1;
    }
  }

  return summary;
}
