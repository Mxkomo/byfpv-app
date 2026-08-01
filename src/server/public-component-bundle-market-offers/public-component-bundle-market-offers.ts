import {
  getMarketCurrencyCode,
} from "../../lib/market/market-currency";
import {
  isMarketCountryCode,
  type MarketCountryCode,
} from "../../lib/market/market-context";
import { PROVIDER_MARKET_OFFER_AVAILABILITY_STATUSES } from "../provider-market-offers/provider-market-offer-types";
import type {
  PublicComponentBundleMarketOfferRow,
  PublicComponentBundleMarketOffersRepository,
  PublicComponentBundleMarketOffersResult,
} from "./public-component-bundle-market-offers-types";

export type PublicComponentBundleMarketOffersErrorCode =
  | "bundle-not-found"
  | "invalid-database-data"
  | "repository-error";

export class PublicComponentBundleMarketOffersError extends Error {
  constructor(
    readonly code: PublicComponentBundleMarketOffersErrorCode,
    message: string,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = "PublicComponentBundleMarketOffersError";
  }
}

function invalidData(message: string): never {
  throw new PublicComponentBundleMarketOffersError(
    "invalid-database-data",
    message,
  );
}

function nonEmptyString(value: unknown, message: string) {
  if (typeof value !== "string" || value.trim() === "") invalidData(message);
  return value;
}

function nullableString(value: unknown, message: string) {
  if (value !== null && typeof value !== "string") invalidData(message);
  return value as string | null;
}

function mapOfferRow(
  row: PublicComponentBundleMarketOfferRow,
  market: MarketCountryCode,
  catalogStatus: "active" | "withdrawn",
) {
  const provider = nonEmptyString(row.provider, "Fournisseur public invalide.");
  const externalProductId = nonEmptyString(
    row.external_product_id,
    "Identifiant fournisseur public invalide.",
  );
  const currency = getMarketCurrencyCode(market);
  const scope = row.offer_scope;

  if (scope !== "listing" && scope !== "variant" && scope !== "catalog-item") {
    invalidData("Portée de l’offre bundle invalide.");
  }
  const parsedScope = scope as "listing" | "variant" | "catalog-item";
  const providerVariantId = row.provider_variant_id;
  if (
    ((parsedScope === "listing" || parsedScope === "catalog-item") &&
      providerVariantId !== null) ||
    (parsedScope === "variant" &&
      (typeof providerVariantId !== "string" || providerVariantId.trim() === ""))
  ) {
    invalidData("Provenance de variante de l’offre bundle incohérente.");
  }

  if (row.country_code !== market) {
    invalidData("Marché de l’offre bundle incohérent.");
  }
  if (
    typeof row.availability_status !== "string" ||
    !PROVIDER_MARKET_OFFER_AVAILABILITY_STATUSES.includes(
      row.availability_status as (typeof PROVIDER_MARKET_OFFER_AVAILABILITY_STATUSES)[number],
    )
  ) {
    invalidData("Disponibilité de l’offre bundle invalide.");
  }

  const amount = row.price_amount;
  const priceCurrency = row.price_currency;
  const price =
    amount === null && priceCurrency === null
      ? null
      : typeof amount === "string" &&
          /^(0|[1-9]\d*)(?:\.\d{1,2})?$/.test(amount) &&
          priceCurrency === currency
        ? { amount, currency }
        : invalidData("Prix public du bundle invalide.");
  const productUrl = nullableString(row.product_url, "URL produit invalide.");
  const affiliateUrl = nullableString(
    row.affiliate_url,
    "URL affiliée invalide.",
  );

  if (
    !(row.current_observed_at instanceof Date) ||
    Number.isNaN(row.current_observed_at.getTime())
  ) {
    invalidData("Date d’observation de l’offre bundle invalide.");
  }

  const availabilityStatus =
    catalogStatus === "withdrawn"
      ? ("unavailable" as const)
      : (row.availability_status as (typeof PROVIDER_MARKET_OFFER_AVAILABILITY_STATUSES)[number]);

  return {
    scope: parsedScope,
    provider,
    externalProductId,
    market,
    currency,
    price,
    availabilityStatus,
    productUrl,
    affiliateUrl,
    offerUrl:
      catalogStatus === "withdrawn" ? null : (affiliateUrl ?? productUrl),
    currentObservedAt: row.current_observed_at,
  };
}

export async function loadPublicComponentBundleMarketOffers({
  repository,
  publicBundleId,
  market,
}: {
  repository: PublicComponentBundleMarketOffersRepository;
  publicBundleId: string;
  market: MarketCountryCode;
}): Promise<PublicComponentBundleMarketOffersResult> {
  if (publicBundleId.trim() === "" || !isMarketCountryCode(market)) {
    throw new PublicComponentBundleMarketOffersError(
      "bundle-not-found",
      "Bundle public introuvable.",
    );
  }

  const rows = await repository.load({ publicBundleId, market });
  const first = rows[0];

  if (!first) {
    throw new PublicComponentBundleMarketOffersError(
      "bundle-not-found",
      "Bundle public introuvable.",
    );
  }
  if (
    first.bundle_id !== publicBundleId ||
    (first.catalog_status !== "active" &&
      first.catalog_status !== "withdrawn")
  ) {
    invalidData("État public du bundle invalide.");
  }

  const catalogStatus = first.catalog_status;
  const offers = rows
    .filter((row) => row.provider !== null)
    .map((row) => {
      if (
        row.bundle_id !== publicBundleId ||
        row.catalog_status !== catalogStatus
      ) {
        invalidData("Résultat d’offre bundle incohérent.");
      }
      return mapOfferRow(row, market, catalogStatus);
    });

  return {
    publicBundleId,
    catalogStatus,
    market,
    currency: getMarketCurrencyCode(market),
    offers,
  };
}
