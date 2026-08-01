import {
  parseMarketCountryCode,
  SUPPORTED_MARKETS,
} from "../../lib/market/market-context";
import { ProviderMarketOfferError } from "./provider-market-offer-errors";
import {
  normalizeProviderMarketOfferObservationInput,
} from "./provider-market-offer-normalization";
import type {
  ProviderMarketOffer,
  ProviderMarketOfferRepository,
  ProviderMarketOfferObservation,
  ProviderMarketOfferObservationResult,
  ProviderMarketOfferTarget,
  RecordProviderMarketOfferObservationInput,
} from "./provider-market-offer-types";

function parseProviderProductId(providerProductId: string) {
  const normalized = providerProductId.trim();

  if (!normalized) {
    throw new ProviderMarketOfferError(
      "invalid-input",
      "Identifiant produit fournisseur invalide.",
    );
  }

  return normalized;
}

function sortOffersBySupportedMarketOrder(offers: ProviderMarketOffer[]) {
  const order = new Map(
    SUPPORTED_MARKETS.map((market, index) => [market.countryCode, index]),
  );

  return [...offers].sort((left, right) => {
    const countryComparison =
      (order.get(left.countryCode) ?? Number.MAX_SAFE_INTEGER) -
      (order.get(right.countryCode) ?? Number.MAX_SAFE_INTEGER);

    if (countryComparison !== 0) {
      return countryComparison;
    }

    return left.id.localeCompare(right.id);
  });
}

export async function recordProviderMarketOfferObservation({
  repository,
  input,
}: {
  repository: ProviderMarketOfferRepository;
  input: RecordProviderMarketOfferObservationInput;
}): Promise<ProviderMarketOfferObservationResult> {
  const normalized = normalizeProviderMarketOfferObservationInput(input);

  return repository.recordProviderMarketOfferObservation(normalized);
}

export async function getCurrentProviderMarketOffer({
  repository,
  providerProductId,
  countryCode,
  target = { scope: "listing", providerVariantId: null },
}: {
  repository: ProviderMarketOfferRepository;
  providerProductId: string;
  countryCode: unknown;
  target?: ProviderMarketOfferTarget;
}): Promise<ProviderMarketOffer | null> {
  const parsedCountryCode = parseMarketCountryCode(countryCode);

  if (!parsedCountryCode) {
    throw new ProviderMarketOfferError(
      "invalid-input",
      "Marché fournisseur invalide.",
    );
  }

  return repository.getCurrentProviderMarketOffer({
    providerProductId: parseProviderProductId(providerProductId),
    countryCode: parsedCountryCode,
    ...target,
  });
}

export async function listCurrentProviderMarketOffersForProduct({
  repository,
  providerProductId,
}: {
  repository: ProviderMarketOfferRepository;
  providerProductId: string;
}): Promise<ProviderMarketOffer[]> {
  const offers = await repository.listCurrentProviderMarketOffersForProduct({
    providerProductId: parseProviderProductId(providerProductId),
  });

  return sortOffersBySupportedMarketOrder(offers);
}

export async function getProviderMarketOfferHistory({
  repository,
  marketOfferId,
}: {
  repository: ProviderMarketOfferRepository;
  marketOfferId: string;
}): Promise<ProviderMarketOfferObservation[]> {
  const normalizedMarketOfferId = parseProviderProductId(marketOfferId);

  return repository.getProviderMarketOfferHistory({
    marketOfferId: normalizedMarketOfferId,
  });
}
