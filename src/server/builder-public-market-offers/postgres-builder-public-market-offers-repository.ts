import "server-only";

import { createClient } from "../../lib/supabase/server";
import { fetchAllRows } from "../../lib/supabase/fetch-all-rows";
import type { MarketCountryCode } from "../../lib/market/market-context";
import type { BuilderPublicMarketOfferTarget } from "../../features/builder/builder-public-market-offer";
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
  external_product_id: string;
  country_code: string;
  availability_status: string;
  price_amount: string | null;
  price_currency: string | null;
  affiliate_url: string | null;
  updated_at: string;
  current_observed_at: string;
  pack_unit_count: number | null;
  components: EmbeddedComponentTarget;
};

type BundleMarketOfferSupabaseRow = {
  id: string;
  public_bundle_id: string;
  offer_scope: string;
  provider_variant_id: string | null;
  provider: string;
  external_product_id: string;
  country_code: string;
  availability_status: string;
  price_amount: string | null;
  price_currency: string | null;
  affiliate_url: string | null;
  updated_at: string;
  current_observed_at: string;
  component_bundles: EmbeddedTargetStatus;
};

/** The offer's target, embedded through its foreign key so its status comes
 * back in the same request (a follow-up `.in("id", [...every target id])`
 * outgrew the URL length limit: HTTP 414 at ~1000 ids, which wiped every
 * price). RLS only exposes active rows to the public client, so a withdrawn
 * target comes back as null — the same "inactive" answer as before. */
type EmbeddedTargetStatus =
  | { catalog_status: string }
  | { catalog_status: string }[]
  | null;

/** A component target also brings its category, which says how many parts
 * one build needs (4 propellers, 4 motors) — see builder-quantities.ts. */
type EmbeddedCategory = { slug: string } | { slug: string }[] | null;
type EmbeddedComponentTarget =
  | { catalog_status: string; component_categories: EmbeddedCategory }
  | { catalog_status: string; component_categories: EmbeddedCategory }[]
  | null;

function embeddedComponentCategory(target: EmbeddedComponentTarget) {
  const row = Array.isArray(target) ? target[0] : target;
  const category = Array.isArray(row?.component_categories)
    ? row.component_categories[0]
    : row?.component_categories;
  return category?.slug ?? null;
}

function isEmbeddedTargetActive(
  target: EmbeddedTargetStatus | EmbeddedComponentTarget,
) {
  const row = Array.isArray(target) ? target[0] : target;
  return row?.catalog_status === "active";
}

async function selectComponentOfferRows({
  market,
  offerId,
  componentId,
}: {
  market?: MarketCountryCode;
  offerId?: string;
  componentId?: string;
}): Promise<BuilderPublicMarketOfferRow[]> {
  const supabase = await createClient();
  const { data: offers, error: offersError } =
    await fetchAllRows<ComponentMarketOfferSupabaseRow>((from, to) => {
      let query = supabase
        .from("component_market_offers")
        .select(
          "id, public_component_id, offer_scope, provider_variant_id, provider, external_product_id, country_code, availability_status, price_amount, price_currency, affiliate_url, updated_at, current_observed_at, pack_unit_count, components(catalog_status, component_categories(slug))",
          { count: "exact" },
        );

      if (market) query = query.eq("country_code", market);
      if (offerId) query = query.eq("id", offerId);
      if (componentId) query = query.eq("public_component_id", componentId);

      return query.order("id", { ascending: true }).range(from, to);
    });

  if (offersError) {
    throw new BuilderPublicMarketOffersError(
      "repository-error",
      "Lecture des offres publiques impossible.",
      { cause: offersError },
    );
  }

  const rows = offers ?? [];

  return rows.map((row) => ({
    offer_id: row.id,
    target_type: "component",
    target_id: row.public_component_id,
    offer_scope: row.offer_scope,
    provider_variant_id: row.provider_variant_id,
    provider: row.provider,
    external_product_id: row.external_product_id,
    country_code: row.country_code,
    availability_status: row.availability_status,
    price_amount: row.price_amount,
    price_currency: row.price_currency,
    affiliate_url: row.affiliate_url,
    updated_at: new Date(row.updated_at),
    observed_at: row.current_observed_at ? new Date(row.current_observed_at) : null,
    target_is_active: isEmbeddedTargetActive(row.components),
    pack_unit_count: row.pack_unit_count,
    target_category: embeddedComponentCategory(row.components),
  })) as BuilderPublicMarketOfferRow[];
}

async function selectBundleOfferRows({
  market,
  offerId,
  bundleId,
}: {
  market?: MarketCountryCode;
  offerId?: string;
  bundleId?: string;
}): Promise<BuilderPublicMarketOfferRow[]> {
  const supabase = await createClient();
  const { data: offers, error: offersError } =
    await fetchAllRows<BundleMarketOfferSupabaseRow>((from, to) => {
      let query = supabase
        .from("component_bundle_market_offers")
        .select(
          "id, public_bundle_id, offer_scope, provider_variant_id, provider, external_product_id, country_code, availability_status, price_amount, price_currency, affiliate_url, updated_at, current_observed_at, component_bundles(catalog_status)",
          { count: "exact" },
        );

      if (market) query = query.eq("country_code", market);
      if (offerId) query = query.eq("id", offerId);
      if (bundleId) query = query.eq("public_bundle_id", bundleId);

      return query.order("id", { ascending: true }).range(from, to);
    });

  if (offersError) {
    throw new BuilderPublicMarketOffersError(
      "repository-error",
      "Lecture des offres publiques impossible.",
      { cause: offersError },
    );
  }

  const rows = offers ?? [];

  return rows.map((row) => ({
    offer_id: row.id,
    target_type: "bundle",
    target_id: row.public_bundle_id,
    offer_scope: row.offer_scope,
    provider_variant_id: row.provider_variant_id,
    provider: row.provider,
    external_product_id: row.external_product_id,
    country_code: row.country_code,
    availability_status: row.availability_status,
    price_amount: row.price_amount,
    price_currency: row.price_currency,
    affiliate_url: row.affiliate_url,
    updated_at: new Date(row.updated_at),
    observed_at: row.current_observed_at ? new Date(row.current_observed_at) : null,
    target_is_active: isEmbeddedTargetActive(row.component_bundles),
  })) as BuilderPublicMarketOfferRow[];
}

function createQueries() {
  const selectRows = async (input: {
    market?: MarketCountryCode;
    offerId?: string;
  }) => {
    const [componentRows, bundleRows] = await Promise.all([
      selectComponentOfferRows(input),
      selectBundleOfferRows(input),
    ]);

    return [...componentRows, ...bundleRows].sort((a, b) => {
      const byDate = b.updated_at.getTime() - a.updated_at.getTime();
      return byDate !== 0 ? byDate : a.offer_id.localeCompare(b.offer_id);
    });
  };

  const selectForTarget = async ({
    targetType,
    targetId,
    market,
  }: {
    targetType: BuilderPublicMarketOfferTarget;
    targetId: string;
    market: MarketCountryCode;
  }) => {
    const rows =
      targetType === "component"
        ? await selectComponentOfferRows({ market, componentId: targetId })
        : await selectBundleOfferRows({ market, bundleId: targetId });

    return rows.sort((a, b) => {
      const byDate = b.updated_at.getTime() - a.updated_at.getTime();
      return byDate !== 0 ? byDate : a.offer_id.localeCompare(b.offer_id);
    });
  };

  return { selectRows, selectForTarget };
}

export function createPostgresBuilderPublicMarketOffersRepository(): BuilderPublicMarketOffersRepository {
  const queries = createQueries();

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
    loadForTarget(input) {
      return safely(() => queries.selectForTarget(input));
    },
  };
}
