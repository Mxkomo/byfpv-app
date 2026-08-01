import "server-only";

import postgres, { type Sql, type TransactionSql } from "postgres";
import type { ProductIngestionDatabaseConfig } from "../product-ingestion/database-config";
import {
  parsePublicComponentMarketOffersJoinedRows,
  type PublicComponentMarketOffersJoinedRow,
} from "./public-component-market-offers-postgres-row";
import {
  toSafePublicComponentMarketOffersRepositoryError,
} from "./public-component-market-offers-errors";
import type {
  PublicComponentMarketOffersRepository,
} from "./public-component-market-offers-types";

export function createPostgresPublicComponentMarketOffersRepository({
  config,
  sql = postgres(config.databaseUrl, { max: 1 }),
}: {
  config: ProductIngestionDatabaseConfig;
  sql?: Sql | TransactionSql;
}): PublicComponentMarketOffersRepository {
  return {
    async loadPublicComponentMarketOffersSource(input) {
      try {
        const rows = (await sql`
          select
            component.id as component_id,
            publication.provider_product_id,
            product.provider,
            product.external_product_id,
            offer.country_code,
            offer.offer_scope,
            offer.provider_variant_id,
            offer.availability_status,
            offer.price_amount,
            offer.price_currency,
            offer.product_url,
            offer.affiliate_url,
            offer.current_observed_at
          from public.components component
          left join private.provider_product_publications publication
            on publication.public_component_id = component.id
           and publication.publication_status = 'published'
          left join private.provider_products product
            on product.id = publication.provider_product_id
          left join private.provider_product_variant_resolutions variant_resolution
            on variant_resolution.provider_product_id = publication.provider_product_id
          left join private.provider_product_market_offers offer
            on offer.provider_product_id = publication.provider_product_id
           and offer.country_code = ${input.market}
           and (
             offer.offer_scope = 'listing'
             or (
               offer.offer_scope = 'variant'
               and offer.provider_variant_id = variant_resolution.resolved_variant_id
             )
           )
          where component.id = ${input.publicComponentId}
            and component.catalog_status = 'active'
          order by
            product.provider asc nulls last,
            publication.provider_product_id asc nulls last
        `) as PublicComponentMarketOffersJoinedRow[];

        return parsePublicComponentMarketOffersJoinedRows(rows);
      } catch (error) {
        throw toSafePublicComponentMarketOffersRepositoryError(
          error,
          "Lecture des offres de marché du composant impossible.",
        );
      }
    },
  };
}
