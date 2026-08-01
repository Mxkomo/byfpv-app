import "server-only";

import postgres, { type Sql } from "postgres";
import type { MarketCountryCode } from "../../lib/market/market-context";
import {
  BuilderPublicMarketOffersError,
  type BuilderPublicMarketOfferRow,
  type BuilderPublicMarketOffersRepository,
} from "./builder-public-market-offers";
import type { ProductIngestionDatabaseConfig } from "../product-ingestion/database-config";

function createQueries(sql: Sql) {
  const selectRows = async ({
    market,
    offerId,
  }: {
    market?: MarketCountryCode;
    offerId?: string;
  }) =>
    (await sql`
      select
        offer.id as offer_id,
        'component'::text as target_type,
        component.id as target_id,
        offer.offer_scope,
        offer.provider_variant_id,
        product.provider,
        offer.country_code,
        offer.availability_status,
        offer.price_amount,
        offer.price_currency,
        offer.affiliate_url,
        offer.updated_at,
        (
          component.catalog_status = 'active'
          and publication.publication_status = 'published'
        ) as target_is_active
      from private.provider_product_market_offers offer
      join private.provider_products product
        on product.id = offer.provider_product_id
      join private.provider_product_publications publication
        on publication.provider_product_id = product.id
       and publication.public_component_id is not null
      join public.components component
        on component.id = publication.public_component_id
      left join private.provider_product_variant_resolutions variant_resolution
        on variant_resolution.provider_product_id = publication.provider_product_id
      where (${market ?? null}::text is null or offer.country_code = ${market ?? null})
        and (${offerId ?? null}::uuid is null or offer.id = ${offerId ?? null})
        and (
          offer.offer_scope = 'listing'
          or (
            offer.offer_scope = 'variant'
            and offer.provider_variant_id = variant_resolution.resolved_variant_id
          )
        )

      union all

      select
        offer.id as offer_id,
        'bundle'::text as target_type,
        bundle.id as target_id,
        offer.offer_scope,
        offer.provider_variant_id,
        offer.provider,
        offer.country_code,
        offer.availability_status,
        offer.price_amount,
        offer.price_currency,
        offer.affiliate_url,
        offer.updated_at,
        (bundle.catalog_status = 'active') as target_is_active
      from public.component_bundle_market_offers offer
      join public.component_bundles bundle
        on bundle.id = offer.public_bundle_id
      where (${market ?? null}::text is null or offer.country_code = ${market ?? null})
        and (${offerId ?? null}::uuid is null or offer.id = ${offerId ?? null})
      order by updated_at desc, offer_id asc
    `) as BuilderPublicMarketOfferRow[];

  return { selectRows };
}

export function createPostgresBuilderPublicMarketOffersRepository({
  config,
  sql = postgres(config.databaseUrl, { max: 1 }),
}: {
  config: ProductIngestionDatabaseConfig;
  sql?: Sql;
}): BuilderPublicMarketOffersRepository {
  const queries = createQueries(sql);

  const safely = async (operation: () => Promise<BuilderPublicMarketOfferRow[]>) => {
    try {
      return await operation();
    } catch (error) {
      throw new BuilderPublicMarketOffersError(
        "repository-error",
        "Lecture des offres publiques impossible.",
        { cause: error },
      );
    }
  };

  return {
    loadForMarket(market) {
      return safely(() => queries.selectRows({ market }));
    },
    loadRedirectSource(offerId) {
      return safely(() => queries.selectRows({ offerId }));
    },
  };
}
