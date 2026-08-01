import "server-only";

import postgres, { type Sql } from "postgres";
import type { ProductIngestionDatabaseConfig } from "../product-ingestion/database-config";
import {
  PublicComponentBundleMarketOffersError,
} from "./public-component-bundle-market-offers";
import type {
  PublicComponentBundleMarketOfferRow,
  PublicComponentBundleMarketOffersRepository,
} from "./public-component-bundle-market-offers-types";

export function createPostgresPublicComponentBundleMarketOffersRepository({
  config,
  sql = postgres(config.databaseUrl, { max: 1 }),
}: {
  config: ProductIngestionDatabaseConfig;
  sql?: Sql;
}): PublicComponentBundleMarketOffersRepository {
  return {
    async load(input) {
      try {
        return (await sql`
          select
            bundle.id as bundle_id,
            bundle.catalog_status,
            offer.provider,
            offer.external_product_id,
            offer.offer_scope,
            offer.provider_variant_id,
            offer.country_code,
            offer.availability_status,
            offer.price_amount,
            offer.price_currency,
            offer.product_url,
            offer.affiliate_url,
            offer.current_observed_at
          from public.component_bundles bundle
          left join public.component_bundle_market_offers offer
            on offer.public_bundle_id = bundle.id
           and offer.country_code = ${input.market}
          where bundle.id = ${input.publicBundleId}
        `) as PublicComponentBundleMarketOfferRow[];
      } catch (error) {
        throw new PublicComponentBundleMarketOffersError(
          "repository-error",
          "Lecture des offres publiques du bundle impossible.",
          { cause: error },
        );
      }
    },
  };
}
