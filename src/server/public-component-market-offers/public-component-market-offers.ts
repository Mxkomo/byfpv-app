import {
  getMarketCurrencyCode,
  type MarketCurrencyCode,
} from "../../lib/market/market-currency";
import {
  isMarketCountryCode,
  type MarketCountryCode,
} from "../../lib/market/market-context";
import {
  PROVIDER_MARKET_OFFER_AVAILABILITY_STATUSES,
  type ProviderMarketOfferAvailabilityStatus,
} from "../provider-market-offers/provider-market-offer-types";
import {
  PublicComponentMarketOffersError,
} from "./public-component-market-offers-errors";
import type {
  LoadPublicComponentMarketOffersInput,
  PublicComponentMarketOffer,
  PublicComponentMarketOfferCurrentOfferSource,
  PublicComponentMarketOfferPublishedProviderProductSource,
  PublicComponentMarketOffersRepository,
  PublicComponentMarketOffersResult,
} from "./public-component-market-offers-types";

const AVAILABILITY_SORT_RANK: Record<ProviderMarketOfferAvailabilityStatus, number> = {
  available: 0,
  unknown: 1,
  unavailable: 2,
};
const SCOPE_SORT_RANK = { variant: 0, listing: 1 } as const;
const PROVIDER_MARKET_OFFER_PRICE_AMOUNT_PATTERN =
  /^(0|[1-9][0-9]*)(\.[0-9]+)?$/;

function normalizePublicComponentId(value: unknown) {
  if (typeof value !== "string") {
    throw new PublicComponentMarketOffersError(
      "invalid-input",
      "Identifiant de composant public invalide.",
    );
  }

  const normalized = value.trim();

  if (!normalized) {
    throw new PublicComponentMarketOffersError(
      "invalid-input",
      "Identifiant de composant public vide.",
    );
  }

  return normalized;
}

function normalizeMarket(value: unknown): MarketCountryCode {
  if (!isMarketCountryCode(value)) {
    throw new PublicComponentMarketOffersError(
      "invalid-market",
      "Marché demandé invalide.",
    );
  }

  return value;
}

function assertNonEmptyString(value: unknown, message: string) {
  if (typeof value !== "string" || value.trim() === "") {
    throw new PublicComponentMarketOffersError("invalid-database-data", message);
  }

  return value;
}

function assertAvailabilityStatus(
  value: unknown,
): ProviderMarketOfferAvailabilityStatus {
  if (
    typeof value !== "string" ||
    !PROVIDER_MARKET_OFFER_AVAILABILITY_STATUSES.includes(
      value as ProviderMarketOfferAvailabilityStatus,
    )
  ) {
    throw new PublicComponentMarketOffersError(
      "invalid-database-data",
      "Statut de disponibilité d’offre incohérent.",
    );
  }

  return value as ProviderMarketOfferAvailabilityStatus;
}

function assertCanonicalCurrency({
  value,
  expectedCurrency,
}: {
  value: unknown;
  expectedCurrency: MarketCurrencyCode;
}) {
  if (typeof value !== "string" || value !== expectedCurrency) {
    throw new PublicComponentMarketOffersError(
      "invalid-database-data",
      "Devise d’offre incohérente avec le marché demandé.",
    );
  }

  return expectedCurrency;
}

function isStrictlyPositiveDecimalAmount(amount: string) {
  const [integerPart, fractionalPart = ""] = amount.split(".");

  return /[1-9]/.test(integerPart) || /[1-9]/.test(fractionalPart);
}

export function compareOrdinalStrings(left: string, right: string) {
  if (left === right) {
    return 0;
  }

  return left < right ? -1 : 1;
}

export function comparePositiveDecimalAmounts(left: string, right: string) {
  const [leftInteger, leftFraction = ""] = left.split(".");
  const [rightInteger, rightFraction = ""] = right.split(".");
  const normalizedLeftInteger = leftInteger.replace(/^0+(?=\d)/, "");
  const normalizedRightInteger = rightInteger.replace(/^0+(?=\d)/, "");

  if (normalizedLeftInteger.length !== normalizedRightInteger.length) {
    return normalizedLeftInteger.length - normalizedRightInteger.length;
  }

  const integerComparison = compareOrdinalStrings(
    normalizedLeftInteger,
    normalizedRightInteger,
  );

  if (integerComparison !== 0) {
    return integerComparison;
  }

  const maxScale = Math.max(leftFraction.length, rightFraction.length);
  const normalizedLeftFraction = leftFraction.padEnd(maxScale, "0");
  const normalizedRightFraction = rightFraction.padEnd(maxScale, "0");

  return compareOrdinalStrings(normalizedLeftFraction, normalizedRightFraction);
}

export function parsePublicComponentMarketOfferPrice({
  amount,
  currency,
  expectedCurrency,
}: {
  amount: string | null;
  currency: string | null;
  expectedCurrency: MarketCurrencyCode;
}): PublicComponentMarketOffer["price"] {
  if (amount === null && currency === null) {
    return null;
  }

  if (amount === null || currency === null) {
    throw new PublicComponentMarketOffersError(
      "invalid-database-data",
      "Paire prix/devise d’offre incomplète.",
    );
  }

  if (!PROVIDER_MARKET_OFFER_PRICE_AMOUNT_PATTERN.test(amount)) {
    throw new PublicComponentMarketOffersError(
      "invalid-database-data",
      "Montant d’offre invalide.",
    );
  }

  if (!isStrictlyPositiveDecimalAmount(amount)) {
    throw new PublicComponentMarketOffersError(
      "invalid-database-data",
      "Montant d’offre non positif.",
    );
  }

  return {
    amount,
    currency: assertCanonicalCurrency({ value: currency, expectedCurrency }),
  };
}

function comparePublicComponentMarketOfferOrder(
  left: PublicComponentMarketOffer,
  right: PublicComponentMarketOffer,
) {
  const scope = SCOPE_SORT_RANK[left.scope] - SCOPE_SORT_RANK[right.scope];

  if (scope !== 0) {
    return scope;
  }

  const availability =
    AVAILABILITY_SORT_RANK[left.availabilityStatus] -
    AVAILABILITY_SORT_RANK[right.availabilityStatus];

  if (availability !== 0) {
    return availability;
  }

  if (left.price && right.price) {
    const price = comparePositiveDecimalAmounts(
      left.price.amount,
      right.price.amount,
    );

    if (price !== 0) {
      return price;
    }
  } else if (left.price && !right.price) {
    return -1;
  } else if (!left.price && right.price) {
    return 1;
  }

  const provider = compareOrdinalStrings(left.provider, right.provider);

  if (provider !== 0) {
    return provider;
  }

  return compareOrdinalStrings(left.providerProductId, right.providerProductId);
}

function parseHttpUrl(value: string | null) {
  if (value === null) {
    return null;
  }

  try {
    const parsed = new URL(value);

    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return value;
    }
  } catch {
    // Handled below with a safe domain error.
  }

  throw new PublicComponentMarketOffersError(
    "invalid-database-data",
    "URL d’offre invalide.",
  );
}

function assertDate(value: unknown, message: string) {
  if (!(value instanceof Date) || Number.isNaN(value.getTime())) {
    throw new PublicComponentMarketOffersError("invalid-database-data", message);
  }

  return value;
}

function assertProviderProductSource(
  source: PublicComponentMarketOfferPublishedProviderProductSource,
) {
  return {
    providerProductId: assertNonEmptyString(
      source.providerProductId,
      "Identifiant produit fournisseur incohérent.",
    ),
    provider: assertNonEmptyString(source.provider, "Provider incohérent."),
    externalProductId: assertNonEmptyString(
      source.externalProductId,
      "Identifiant externe fournisseur incohérent.",
    ),
  };
}

function toOffer({
  source,
  providerProduct,
  market,
  expectedCurrency,
}: {
  source: PublicComponentMarketOfferCurrentOfferSource;
  providerProduct: PublicComponentMarketOfferPublishedProviderProductSource;
  market: MarketCountryCode;
  expectedCurrency: MarketCurrencyCode;
}): PublicComponentMarketOffer {
  if (source.countryCode !== market) {
    throw new PublicComponentMarketOffersError(
      "invalid-database-data",
      "Marché d’offre incohérent avec le marché demandé.",
    );
  }

  const availabilityStatus = assertAvailabilityStatus(source.availabilityStatus);
  if (
    (source.scope === "listing" && source.providerVariantId !== null) ||
    (source.scope === "variant" && !source.providerVariantId)
  ) {
    throw new PublicComponentMarketOffersError(
      "invalid-database-data",
      "Cible d’offre incohérente.",
    );
  }
  const price = parsePublicComponentMarketOfferPrice({
    amount: source.priceAmount,
    currency: source.priceCurrency,
    expectedCurrency,
  });
  const productUrl = parseHttpUrl(source.productUrl);
  const affiliateUrl = parseHttpUrl(source.affiliateUrl);

  return {
    scope: source.scope,
    providerProductId: providerProduct.providerProductId,
    provider: providerProduct.provider,
    externalProductId: providerProduct.externalProductId,
    market,
    currency: expectedCurrency,
    price,
    availabilityStatus,
    productUrl,
    affiliateUrl,
    offerUrl: affiliateUrl ?? productUrl,
    currentObservedAt: assertDate(
      source.currentObservedAt,
      "Date d’observation d’offre invalide.",
    ),
  };
}

export function sortPublicComponentMarketOffers(
  offers: readonly PublicComponentMarketOffer[],
) {
  return [...offers].sort(comparePublicComponentMarketOfferOrder);
}

export function arePublicComponentMarketOffersSorted(
  offers: readonly PublicComponentMarketOffer[],
) {
  return offers.every((offer, index) => {
    const next = offers[index + 1];

    return !next || comparePublicComponentMarketOfferOrder(offer, next) <= 0;
  });
}

export async function loadPublicComponentMarketOffers({
  repository,
  input,
}: {
  repository: PublicComponentMarketOffersRepository;
  input: LoadPublicComponentMarketOffersInput;
}): Promise<PublicComponentMarketOffersResult> {
  const publicComponentId = normalizePublicComponentId(input.publicComponentId);
  const market = normalizeMarket(input.market);
  const currency = getMarketCurrencyCode(market);
  const source = await repository.loadPublicComponentMarketOffersSource({
    publicComponentId,
    market,
  });

  if (!source.publicComponentExists) {
    throw new PublicComponentMarketOffersError(
      "public-component-not-found",
      "Composant public introuvable.",
    );
  }

  const providerProductsById = new Map(
    source.publishedProviderProducts.map((providerProduct) => {
      const normalized = assertProviderProductSource(providerProduct);

      return [normalized.providerProductId, normalized] as const;
    }),
  );
  const seenOfferKeys = new Set<string>();
  const offers = source.currentOffers.map((offerSource) => {
    const providerProductId = assertNonEmptyString(
      offerSource.providerProductId,
      "Identifiant produit fournisseur d’offre incohérent.",
    );
    const providerProduct = providerProductsById.get(providerProductId);

    if (!providerProduct) {
      throw new PublicComponentMarketOffersError(
        "invalid-database-data",
        "Offre courante sans publication fournisseur published.",
      );
    }

    const key = `${providerProductId}:${offerSource.countryCode}:${offerSource.scope}:${offerSource.providerVariantId ?? "listing"}`;

    if (seenOfferKeys.has(key)) {
      throw new PublicComponentMarketOffersError(
        "invalid-database-data",
        "Offres courantes dupliquées pour un produit fournisseur et un marché.",
      );
    }

    seenOfferKeys.add(key);

    return toOffer({
      source: offerSource,
      providerProduct,
      market,
      expectedCurrency: currency,
    });
  });

  return {
    publicComponentId,
    market,
    currency,
    linkedPublishedProviderProductCount: providerProductsById.size,
    offers: sortPublicComponentMarketOffers(offers),
  };
}
