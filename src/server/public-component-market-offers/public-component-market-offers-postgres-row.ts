import {
  PublicComponentMarketOffersError,
} from "./public-component-market-offers-errors";
import type {
  PublicComponentMarketOfferCurrentOfferSource,
  PublicComponentMarketOffersSource,
} from "./public-component-market-offers-types";

export type PublicComponentMarketOffersJoinedRow = {
  component_id: string;
  provider_product_id: string | null;
  provider: string | null;
  external_product_id: string | null;
  country_code: string | null;
  offer_scope: string | null;
  provider_variant_id: string | null;
  availability_status: string | null;
  price_amount: string | null;
  price_currency: string | null;
  product_url: string | null;
  affiliate_url: string | null;
  current_observed_at: Date | null;
};

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim() !== "";
}

function hasAnyOfferColumn(row: PublicComponentMarketOffersJoinedRow) {
  return (
    row.country_code !== null ||
    row.offer_scope !== null ||
    row.provider_variant_id !== null ||
    row.availability_status !== null ||
    row.price_amount !== null ||
    row.price_currency !== null ||
    row.product_url !== null ||
    row.affiliate_url !== null ||
    row.current_observed_at !== null
  );
}

function assertNoOfferColumns(row: PublicComponentMarketOffersJoinedRow) {
  if (hasAnyOfferColumn(row)) {
    throw new PublicComponentMarketOffersError(
      "invalid-database-data",
      "Projection d’offre jointe incohérente.",
    );
  }
}

function assertNoProviderColumns(row: PublicComponentMarketOffersJoinedRow) {
  if (row.provider !== null || row.external_product_id !== null) {
    throw new PublicComponentMarketOffersError(
      "invalid-database-data",
      "Projection de publication jointe incohérente.",
    );
  }

  assertNoOfferColumns(row);
}

function assertPricePair(row: PublicComponentMarketOffersJoinedRow) {
  if (
    (row.price_amount === null && row.price_currency !== null) ||
    (row.price_amount !== null && row.price_currency === null)
  ) {
    throw new PublicComponentMarketOffersError(
      "invalid-database-data",
      "Projection de prix jointe incohérente.",
    );
  }
}

function assertCompleteOffer(
  row: PublicComponentMarketOffersJoinedRow,
): row is PublicComponentMarketOffersJoinedRow & {
  country_code: string;
  availability_status: string;
  current_observed_at: Date;
} {
  if (!hasAnyOfferColumn(row)) {
    return false;
  }

  if (
    !isNonEmptyString(row.country_code) ||
    !isNonEmptyString(row.offer_scope) ||
    !isNonEmptyString(row.availability_status) ||
    !(row.current_observed_at instanceof Date)
  ) {
    throw new PublicComponentMarketOffersError(
      "invalid-database-data",
      "Projection d’offre jointe partielle.",
    );
  }

  assertPricePair(row);

  return true;
}

function parseOfferTarget(row: PublicComponentMarketOffersJoinedRow) {
  if (row.offer_scope === "listing" && row.provider_variant_id === null) {
    return { scope: "listing" as const, providerVariantId: null };
  }

  if (
    row.offer_scope === "variant" &&
    isNonEmptyString(row.provider_variant_id)
  ) {
    return {
      scope: "variant" as const,
      providerVariantId: row.provider_variant_id,
    };
  }

  throw new PublicComponentMarketOffersError(
    "invalid-database-data",
    "Cible d’offre jointe incohérente.",
  );
}

export function parsePublicComponentMarketOffersJoinedRows(
  rows: readonly PublicComponentMarketOffersJoinedRow[],
): PublicComponentMarketOffersSource {
  if (rows.length === 0) {
    return {
      publicComponentExists: false,
      publishedProviderProducts: [],
      currentOffers: [],
    };
  }

  const providerProductsById = new Map<
    string,
    {
      providerProductId: string;
      provider: string;
      externalProductId: string;
    }
  >();
  const currentOffers: PublicComponentMarketOfferCurrentOfferSource[] = [];

  for (const row of rows) {
    if (!isNonEmptyString(row.component_id)) {
      throw new PublicComponentMarketOffersError(
        "invalid-database-data",
        "Projection de composant public incohérente.",
      );
    }

    if (row.provider_product_id === null) {
      assertNoProviderColumns(row);
      continue;
    }

    if (
      !isNonEmptyString(row.provider_product_id) ||
      !isNonEmptyString(row.provider) ||
      !isNonEmptyString(row.external_product_id)
    ) {
      throw new PublicComponentMarketOffersError(
        "invalid-database-data",
        "Projection produit fournisseur jointe incohérente.",
      );
    }

    const existing = providerProductsById.get(row.provider_product_id);
    const providerProduct = {
      providerProductId: row.provider_product_id,
      provider: row.provider,
      externalProductId: row.external_product_id,
    };

    if (existing) {
      if (
        existing.provider !== providerProduct.provider ||
        existing.externalProductId !== providerProduct.externalProductId
      ) {
        throw new PublicComponentMarketOffersError(
          "invalid-database-data",
          "Identité produit fournisseur jointe incohérente.",
        );
      }
    } else {
      providerProductsById.set(row.provider_product_id, providerProduct);
    }

    if (assertCompleteOffer(row)) {
      const countryCode = row.country_code;
      const availabilityStatus = row.availability_status;
      const currentObservedAt = row.current_observed_at;
      const target = parseOfferTarget(row);

      currentOffers.push({
        providerProductId: row.provider_product_id,
        ...target,
        countryCode,
        availabilityStatus,
        priceAmount: row.price_amount,
        priceCurrency: row.price_currency,
        productUrl: row.product_url,
        affiliateUrl: row.affiliate_url,
        currentObservedAt,
      });
    }
  }

  return {
    publicComponentExists: true,
    publishedProviderProducts: [...providerProductsById.values()],
    currentOffers,
  };
}
