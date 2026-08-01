import {
  parseMarketCountryCode,
  type MarketCountryCode,
} from "../../lib/market/market-context";
import { hashProviderPayload } from "../product-ingestion/provider-payload";
import { normalizeProviderProductHttpUrl } from "../provider-product-review/provider-product-review-media";
import { normalizeProviderProductReviewPrice } from "../provider-product-review/provider-product-review-price";
import { ProviderMarketOfferError } from "./provider-market-offer-errors";
import {
  PROVIDER_MARKET_OFFER_AVAILABILITY_STATUSES,
  PROVIDER_MARKET_OFFER_SCOPES,
  type NormalizedProviderMarketOfferObservationInput,
  type ProviderMarketOfferAvailabilityStatus,
  type ProviderMarketOfferPrice,
  type ProviderMarketOfferScope,
  type RecordProviderMarketOfferObservationInput,
} from "./provider-market-offer-types";

export function isProviderMarketOfferAvailabilityStatus(
  value: unknown,
): value is ProviderMarketOfferAvailabilityStatus {
  return (
    typeof value === "string" &&
    PROVIDER_MARKET_OFFER_AVAILABILITY_STATUSES.includes(
      value as ProviderMarketOfferAvailabilityStatus,
    )
  );
}

export function isProviderMarketOfferScope(
  value: unknown,
): value is ProviderMarketOfferScope {
  return (
    typeof value === "string" &&
    PROVIDER_MARKET_OFFER_SCOPES.includes(value as ProviderMarketOfferScope)
  );
}

function parseNonEmptyString(value: unknown) {
  if (typeof value !== "string") {
    return null;
  }

  const normalized = value.trim();

  return normalized.length > 0 ? normalized : null;
}

function parseNullableNonEmptyString(value: unknown) {
  if (value === null) {
    return null;
  }

  return parseNonEmptyString(value);
}

function parseObservedAt(value: unknown) {
  if (!(value instanceof Date) || !Number.isFinite(value.getTime())) {
    return null;
  }

  return value;
}

export function normalizeProviderMarketOfferPrice(
  price: ProviderMarketOfferPrice | null,
) {
  if (price === null) {
    return null;
  }

  return normalizeProviderProductReviewPrice({
    amount: price.amount,
    currency: price.currency,
  });
}

export function hashProviderMarketOfferContent(input: {
  countryCode: MarketCountryCode;
  availabilityStatus: ProviderMarketOfferAvailabilityStatus;
  price: ProviderMarketOfferPrice | null;
  productUrl: string | null;
  affiliateUrl: string | null;
  sourceSnapshotId: string | null;
}) {
  return hashProviderPayload({
    affiliateUrl: input.affiliateUrl,
    availabilityStatus: input.availabilityStatus,
    countryCode: input.countryCode,
    price: input.price,
    productUrl: input.productUrl,
    sourceSnapshotId: input.sourceSnapshotId,
  });
}

export function normalizeProviderMarketOfferObservationInput(
  input: RecordProviderMarketOfferObservationInput,
): NormalizedProviderMarketOfferObservationInput {
  const providerProductId = parseNonEmptyString(input.providerProductId);
  const countryCode = parseMarketCountryCode(input.countryCode);
  const availabilityStatus = isProviderMarketOfferAvailabilityStatus(
    input.availabilityStatus,
  )
    ? input.availabilityStatus
    : null;
  const scope =
    input.scope === undefined
      ? "listing"
      : isProviderMarketOfferScope(input.scope)
        ? input.scope
        : null;
  const providerVariantId = parseNullableNonEmptyString(
    input.providerVariantId ?? null,
  );
  const price = normalizeProviderMarketOfferPrice(input.price);
  const productUrl = normalizeProviderProductHttpUrl(input.productUrl);
  const affiliateUrl = normalizeProviderProductHttpUrl(input.affiliateUrl);
  const sourceSnapshotId = parseNullableNonEmptyString(input.sourceSnapshotId);
  const observedAt = parseObservedAt(input.observedAt);

  if (
    !providerProductId ||
    !countryCode ||
    !availabilityStatus ||
    !scope ||
    (scope === "listing" && providerVariantId !== null) ||
    (scope === "variant" && providerVariantId === null) ||
    input.price !== null && !price ||
    input.productUrl !== null && input.productUrl.trim() !== "" && !productUrl ||
    input.affiliateUrl !== null && input.affiliateUrl.trim() !== "" && !affiliateUrl ||
    input.sourceSnapshotId !== null && !sourceSnapshotId ||
    !observedAt
  ) {
    throw new ProviderMarketOfferError(
      "invalid-input",
      "Observation d’offre fournisseur invalide.",
    );
  }

  const normalized = {
    providerProductId,
    countryCode,
    availabilityStatus,
    scope,
    providerVariantId,
    price,
    productUrl,
    affiliateUrl,
    sourceSnapshotId,
    observedAt,
  };

  return {
    ...normalized,
    contentHash: hashProviderMarketOfferContent(normalized),
  };
}
