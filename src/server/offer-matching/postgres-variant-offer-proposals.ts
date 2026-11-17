// Variant-level offer proposals (private.component_offer_variant_proposals):
// one variant (sku_id) of an AliExpress listing for a catalog item or stack,
// validated in /review/offers. Accepting one makes the item's offer on that
// listing a VARIANT offer (offer_scope 'variant'), priced from that variant
// only by the daily refresh (scripts/refresh-market-offers.ts):
//   - the variant row needs its provider product, snapshot and ingestion run
//     (foreign keys): created, or the known provider product reused;
//   - an existing listing-level offer of the item on that listing is
//     converted (same row), else the offer is created;
//   - lot size: an offer's existing count is kept (it may be the reviewer's),
//     else the variant's (scripts/set-offer-pack-unit-counts.ts: reviewer >
//     variant > title).

import { createHash } from "node:crypto";
import type { JSONValue, Sql } from "postgres";
import { variantSourceUrl } from "../aliexpress/aliexpress-sku";

export type VariantOfferProposalSource = "sold-in-listing" | "replacement";

export type VariantOfferProposalInput = Readonly<{
  publicComponentId: string | null;
  publicBundleId: string | null;
  externalProductId: string;
  skuId: string;
  countryCode: string;
  listingTitle: string | null;
  variantLabel: string;
  variantProperties: Record<string, string>;
  variantImageUrl: string | null;
  priceAmount: string | null;
  priceCurrency: string | null;
  affiliateUrl: string | null;
  packUnitCount: number | null;
  source: VariantOfferProposalSource;
  reason: string;
  skuSnapshot: Record<string, unknown>;
  fetchedAt: Date;
}>;

export type VariantOfferProposalRow = {
  id: string;
  public_component_id: string | null;
  public_bundle_id: string | null;
  target_name: string;
  target_slug: string;
  target_category: string;
  external_product_id: string;
  sku_id: string;
  country_code: string;
  listing_title: string | null;
  variant_label: string;
  variant_properties: Record<string, string>;
  variant_image_url: string | null;
  price_amount: string | null;
  price_currency: string | null;
  affiliate_url: string | null;
  pack_unit_count: number | null;
  source: VariantOfferProposalSource;
  reason: string;
  sku_snapshot: Record<string, unknown>;
  fetched_at: Date;
  status: "pending" | "accepted" | "rejected";
  decided_at: Date | null;
  /** The item's current offer on this listing, if any. */
  current_offer_scope: "listing" | "variant" | null;
  current_offer_price: string | null;
  current_pack_unit_count: number | null;
};

export function createPostgresVariantOfferProposals(sql: Sql) {
  const TARGETS = sql`(
    select c.id, c.brand || ' ' || c.model as name, c.slug, cat.slug as category
    from public.components c join public.component_categories cat on cat.id = c.category_id
    union all
    select b.id, b.brand || ' ' || b.model, b.slug, 'fc-esc-stack' from public.component_bundles b
  )`;

  const SELECT = sql`
    select p.*, t.name as target_name, t.slug as target_slug, t.category as target_category,
           coalesce(co.offer_scope, bo.offer_scope) as current_offer_scope,
           coalesce(co.price_amount, bo.price_amount) as current_offer_price,
           co.pack_unit_count as current_pack_unit_count
    from private.component_offer_variant_proposals p
    join ${TARGETS} t on t.id = coalesce(p.public_component_id, p.public_bundle_id)
    left join public.component_market_offers co
      on co.public_component_id = p.public_component_id and co.external_product_id = p.external_product_id
     and co.country_code = p.country_code and co.provider = p.provider
    left join public.component_bundle_market_offers bo
      on bo.public_bundle_id = p.public_bundle_id and bo.external_product_id = p.external_product_id
     and bo.country_code = p.country_code and bo.provider = p.provider
  `;

  return {
    /** Inserts a proposal unless this (item, listing, variant) is already
     * known, whatever its status: a rejected variant never comes back. */
    async propose(input: VariantOfferProposalInput): Promise<boolean> {
      const rows = await sql`
        insert into private.component_offer_variant_proposals
          (public_component_id, public_bundle_id, external_product_id, sku_id, country_code, listing_title,
           variant_label, variant_properties, variant_image_url, price_amount, price_currency, affiliate_url,
           pack_unit_count, source, reason, sku_snapshot, fetched_at)
        values (${input.publicComponentId}, ${input.publicBundleId}, ${input.externalProductId}, ${input.skuId}, ${input.countryCode},
                ${input.listingTitle}, ${input.variantLabel}, ${sql.json(input.variantProperties as JSONValue)}, ${input.variantImageUrl},
                ${input.priceAmount}, ${input.priceCurrency}, ${input.affiliateUrl}, ${input.packUnitCount}, ${input.source},
                ${input.reason}, ${sql.json(input.skuSnapshot as JSONValue)}, ${input.fetchedAt})
        on conflict on constraint component_offer_variant_proposals_unique do nothing
        returning id
      `;
      return rows.length > 0;
    },

    async listPending(): Promise<VariantOfferProposalRow[]> {
      return (await sql`${SELECT} where p.status = 'pending' order by t.name, p.price_amount::numeric`) as VariantOfferProposalRow[];
    },

    async listAccepted(): Promise<VariantOfferProposalRow[]> {
      return (await sql`${SELECT} where p.status = 'accepted' order by t.slug, p.external_product_id`) as VariantOfferProposalRow[];
    },

    async counts() {
      return (await sql`
        select status, count(*)::int as count from private.component_offer_variant_proposals group by status
      `) as Array<{ status: string; count: number }>;
    },

    async reject(id: string) {
      await sql`
        update private.component_offer_variant_proposals set status = 'rejected', decided_at = now()
        where id = ${id} and status = 'pending'
      `;
    },

    async accept(id: string) {
      await sql.begin(async (transaction) => {
        const [proposal] = (await transaction`
          select p.*, t.category as target_category
          from private.component_offer_variant_proposals p
          join ${TARGETS} t on t.id = coalesce(p.public_component_id, p.public_bundle_id)
          where p.id = ${id} for update of p
        `) as Array<VariantOfferProposalRow>;
        if (!proposal) throw new Error("proposition introuvable");
        if (proposal.status !== "pending") return;
        const snapshotText = JSON.stringify(proposal.sku_snapshot);
        const [run] = (await transaction`
          insert into private.provider_ingestion_runs
            (provider, source_query, requested_limit, status, started_at, finished_at, fetched_count, stored_count)
          values ('aliexpress', ${`sku-detail ${proposal.external_product_id} (variant proposal ${proposal.id})`}, 1,
                  'succeeded', ${proposal.fetched_at}, ${proposal.fetched_at}, 1, 1)
          returning id
        `) as Array<{ id: string }>;
        const [snapshot] = (await transaction`
          insert into private.provider_product_snapshots
            (ingestion_run_id, provider, external_product_id, raw_payload, payload_hash, fetched_at)
          values (${run!.id}, 'aliexpress', ${proposal.external_product_id}, ${transaction.json(proposal.sku_snapshot as JSONValue)},
                  ${createHash("sha256").update(snapshotText).digest("hex")}, ${proposal.fetched_at})
          returning id
        `) as Array<{ id: string }>;
        // A provider product already known is reused as it is.
        const [product] = (await transaction`
          insert into private.provider_products
            (provider, external_product_id, title, product_url, price_amount, price_currency, review_status,
             first_seen_at, last_seen_at, last_ingestion_run_id, last_snapshot_id, created_at, updated_at, reviewed_category)
          values ('aliexpress', ${proposal.external_product_id}, ${proposal.listing_title},
                  ${`https://www.aliexpress.com/item/${proposal.external_product_id}.html`}, ${proposal.price_amount}, ${proposal.price_currency},
                  'approved', ${proposal.fetched_at}, ${proposal.fetched_at}, ${run!.id}, ${snapshot!.id}, now(), now(), ${proposal.target_category})
          on conflict (provider, external_product_id) do update set updated_at = private.provider_products.updated_at
          returning id
        `) as Array<{ id: string }>;
        const productUrl = variantSourceUrl(proposal.external_product_id, proposal.sku_id);
        const [variant] = (await transaction`
          insert into private.provider_product_variants
            (provider_product_id, external_variant_id, attributes, price_amount, price_currency, availability_status,
             product_url, affiliate_url, source_snapshot_id, observed_at, created_at, updated_at)
          values (${product!.id}, ${proposal.sku_id}, ${transaction.json(proposal.variant_properties as JSONValue)},
                  ${proposal.price_amount}, ${proposal.price_currency}, 'unknown', ${productUrl}, ${proposal.affiliate_url},
                  ${snapshot!.id}, ${proposal.fetched_at}, now(), now())
          on conflict (provider_product_id, external_variant_id) do update
            set attributes = excluded.attributes, price_amount = excluded.price_amount, price_currency = excluded.price_currency,
                product_url = excluded.product_url, affiliate_url = coalesce(excluded.affiliate_url, private.provider_product_variants.affiliate_url),
                source_snapshot_id = excluded.source_snapshot_id, observed_at = excluded.observed_at, updated_at = now()
          returning id
        `) as Array<{ id: string }>;
        if (proposal.public_component_id) {
          await transaction`
            insert into public.component_market_offers
              (public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code,
               availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at,
               pack_unit_count)
            values (${proposal.public_component_id}, 'aliexpress', ${proposal.external_product_id}, 'variant', ${variant!.id},
                    ${proposal.country_code}, 'unknown', ${proposal.price_amount}, ${proposal.price_currency}, ${productUrl},
                    ${proposal.affiliate_url}, ${proposal.fetched_at}, now(), ${proposal.pack_unit_count})
            on conflict (public_component_id, external_product_id, country_code) do update
              set offer_scope = 'variant', provider_variant_id = excluded.provider_variant_id,
                  price_amount = excluded.price_amount, price_currency = excluded.price_currency,
                  product_url = excluded.product_url, affiliate_url = coalesce(excluded.affiliate_url, public.component_market_offers.affiliate_url),
                  current_observed_at = excluded.current_observed_at, missing_product_streak = 0,
                  availability_status = case when public.component_market_offers.availability_status = 'unavailable' then 'unknown'
                                             else public.component_market_offers.availability_status end,
                  pack_unit_count = coalesce(public.component_market_offers.pack_unit_count, excluded.pack_unit_count)
          `;
        } else {
          await transaction`
            insert into public.component_bundle_market_offers
              (public_bundle_id, provider, external_product_id, offer_scope, provider_variant_id, country_code,
               availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at)
            values (${proposal.public_bundle_id}, 'aliexpress', ${proposal.external_product_id}, 'variant', ${variant!.id},
                    ${proposal.country_code}, 'unknown', ${proposal.price_amount}, ${proposal.price_currency}, ${productUrl},
                    ${proposal.affiliate_url}, ${proposal.fetched_at}, now())
            on conflict (public_bundle_id, external_product_id, country_code) do update
              set offer_scope = 'variant', provider_variant_id = excluded.provider_variant_id,
                  price_amount = excluded.price_amount, price_currency = excluded.price_currency,
                  product_url = excluded.product_url, affiliate_url = coalesce(excluded.affiliate_url, public.component_bundle_market_offers.affiliate_url),
                  current_observed_at = excluded.current_observed_at, missing_product_streak = 0,
                  availability_status = case when public.component_bundle_market_offers.availability_status = 'unavailable' then 'unknown'
                                             else public.component_bundle_market_offers.availability_status end
          `;
        }
        // One variant offer per (item, listing): the other pending variants
        // proposed for the same pair are settled by this choice.
        await transaction`
          update private.component_offer_variant_proposals
          set status = case when id = ${proposal.id} then 'accepted' else 'rejected' end, decided_at = now()
          where status = 'pending' and external_product_id = ${proposal.external_product_id} and country_code = ${proposal.country_code}
            and public_component_id is not distinct from ${proposal.public_component_id}
            and public_bundle_id is not distinct from ${proposal.public_bundle_id}
        `;
      });
    },
  };
}

export type PostgresVariantOfferProposals = ReturnType<typeof createPostgresVariantOfferProposals>;
