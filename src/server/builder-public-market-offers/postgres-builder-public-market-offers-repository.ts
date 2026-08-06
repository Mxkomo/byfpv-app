import "server-only";

import type { Sql } from "postgres";
import { createClient } from "../../lib/supabase/server";
import type { MarketCountryCode } from "../../lib/market/market-context";
import {
  BuilderPublicMarketOffersError,
  type BuilderPublicMarketOfferRow,
  type BuilderPublicMarketOffersRepository,
} from "./builder-public-market-offers";

type ComponentMarketOfferSupabaseRow = {
  id: string;
  public_component_id: string;
  offer_scope: string;
  provider_variant_id: string | null;
  provider: string;
  country_code: string;
  availability_status: string;
  price_amount: string | null;
  price_currency: string | null;
  affiliate_url: string | null;
  updated_at: string;
};

async function selectComponentOfferRows({
  market,
  offerId,
}: {
  market?: MarketCountryCode;
  offerId?: string;
}): Promise<BuilderPublicMarketOfferRow[]> {
  const supabase = await createClient();
  let query = supabase
    .from("component_market_offers")
    .select(
      "id, public_component_id, offer_scope, provider_variant_id, provider, country_code, availability_status, price_amount, price_currency, affiliate_url, updated_at",
    );

  if (market) query = query.eq("country_code", market);
  if (offerId) query = query.eq("id", offerId);

  const { data: offers, error: offersError } = await query;

  if (offersError) {
    throw new BuilderPublicMarketOffersError(
      "repository-error",
      "Lecture des offres publiques impossible.",
      { cause: offersError },
    );
  }

  const rows = (offers ?? []) as ComponentMarketOfferSupabaseRow[];

  if (rows.length === 0) return [];

  const componentIds = [...new Set(rows.map((row) => row.public_component_id))];
  const { data: components, error: componentsError } = await supabase
    .from("components")
    .select("id, catalog_status")
    .in("id", componentIds);

  if (componentsError) {
    throw new BuilderPublicMarketOffersError(
      "repository-error",
      "Lecture des offres publiques impossible.",
      { cause: componentsError },
    );
  }

  const activeComponentIds = new Set(
    (components ?? [])
      .filter((component) => component.catalog_status === "active")
      .map((component) => component.id as string),
  );

  return rows.map((row) => ({
    offer_id: row.id,
    target_type: "component",
    target_id: row.public_component_id,
    offer_scope: row.offer_scope,
    provider_variant_id: row.provider_variant_id,
    provider: row.provider,
    country_code: row.country_code,
    availability_status: row.availability_status,
    price_amount: row.price_amount,
    price_currency: row.price_currency,
    affiliate_url: row.affiliate_url,
    updated_at: new Date(row.updated_at),
    target_is_active: activeComponentIds.has(row.public_component_id),
  })) as BuilderPublicMarketOfferRow[];
}

function createQueries(sql: Sql | null) {
  const selectBundleRows = async ({
    market,
    offerId,
  }: {
    market?: MarketCountryCode;
    offerId?: string;
  }): Promise<BuilderPublicMarketOfferRow[]> => {
    if (!sql) return [];

    return (await sql`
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
    `) as BuilderPublicMarketOfferRow[];
  };

  const selectRows = async (input: {
    market?: MarketCountryCode;
    offerId?: string;
  }) => {
    const [componentRows, bundleRows] = await Promise.all([
      selectComponentOfferRows(input),
      selectBundleRows(input),
    ]);

    return [...componentRows, ...bundleRows].sort((a, b) => {
      const byDate = b.updated_at.getTime() - a.updated_at.getTime();
      return byDate !== 0 ? byDate : a.offer_id.localeCompare(b.offer_id);
    });
  };

  return { selectRows };
}

export function createPostgresBuilderPublicMarketOffersRepository({
  sql,
}: {
  sql: Sql | null;
}): BuilderPublicMarketOffersRepository {
  const queries = createQueries(sql);

  const safely = async (operation: () => Promise<BuilderPublicMarketOfferRow[]>) => {
    try {
      return await operation();
    } catch (error) {
      if (error instanceof BuilderPublicMarketOffersError) throw error;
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
