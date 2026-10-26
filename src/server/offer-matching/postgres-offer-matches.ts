// Offer matches of published components and FC+ESC stacks
// (private.component_offer_matches) and their attachment to the public
// catalog (public.component_market_offers or, for a stack,
// public.component_bundle_market_offers; offer_scope 'listing': the
// listing's price, SKU unknown).

import type { Sql } from "postgres";
import { PACK_UNIT_COUNT_CATEGORIES, parseOfferPackUnitCount } from "./offer-pack-unit-count";

export type OfferMatchRow = {
  id: string;
  public_component_id: string | null;
  public_bundle_id: string | null;
  component_name: string;
  component_slug: string;
  /** Category slug of the component, "fc-esc-stack" for a stack. */
  component_category: string;
  external_product_id: string;
  country_code: string;
  title: string;
  product_url: string | null;
  affiliate_url: string | null;
  image_url: string | null;
  price_amount: string | null;
  price_currency: string | null;
  score: string;
  score_details: Record<string, unknown>;
  created_at: Date;
  decision: "auto" | "to-validate";
  status: "pending" | "accepted" | "rejected";
};

export type PackOfferRow = {
  id: string;
  component_name: string;
  component_slug: string;
  component_category: string;
  external_product_id: string;
  price_amount: string | null;
  price_currency: string | null;
  product_url: string | null;
  pack_unit_count: number | null;
  title: string | null;
};

// An attached listing is "unknown", like every offer the daily refresh keeps
// alive: the search proves the listing is served, not that it is in stock.
export function createPostgresOfferMatches(sql: Sql) {
  // Components and stacks, as one target list (name, slug, category).
  const TARGETS = sql`(
    select c.id, c.brand || ' ' || c.model as name, c.slug, cat.slug as category
    from public.components c join public.component_categories cat on cat.id = c.category_id
    union all
    select b.id, b.brand || ' ' || b.model, b.slug, 'fc-esc-stack' from public.component_bundles b
  )`;

  async function attach(matchId: string) {
    await sql.begin(async (transaction) => {
      const [match] = (await transaction`
        select * from private.component_offer_matches where id = ${matchId} for update
      `) as Array<Omit<OfferMatchRow, "component_name" | "component_slug" | "component_category">>;
      if (!match) throw new Error("rapprochement introuvable");
      if (match.public_bundle_id) {
        await transaction`
          insert into public.component_bundle_market_offers
            (public_bundle_id, provider, external_product_id, offer_scope, provider_variant_id, country_code,
             availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at)
          values (${match.public_bundle_id}, 'aliexpress', ${match.external_product_id}, 'listing', null, ${match.country_code},
                  'unknown', ${match.price_amount}, ${match.price_currency}, ${match.product_url}, ${match.affiliate_url}, now(), now())
          on conflict (public_bundle_id, external_product_id, country_code) do nothing
        `;
      } else {
        // Propellers and motors: the lot's content, when the title states it
        // (null otherwise — set by the reviewer, never guessed).
        const [target] = (await transaction`
          select cat.slug as category from public.components c
          join public.component_categories cat on cat.id = c.category_id
          where c.id = ${match.public_component_id}
        `) as Array<{ category: string }>;
        const packUnitCount = target ? parseOfferPackUnitCount(target.category, match.title) : null;
        await transaction`
          insert into public.component_market_offers
            (public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code,
             availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at,
             pack_unit_count)
          values (${match.public_component_id}, 'aliexpress', ${match.external_product_id}, 'listing', null, ${match.country_code},
                  'unknown', ${match.price_amount}, ${match.price_currency}, ${match.product_url}, ${match.affiliate_url}, now(), now(),
                  ${packUnitCount})
          on conflict (public_component_id, external_product_id, country_code) do nothing
        `;
      }
      await transaction`
        update private.component_offer_matches set status = 'accepted', decided_at = now() where id = ${matchId}
      `;
    });
  }

  return {
    attach,

    async reject(matchId: string) {
      await sql`
        update private.component_offer_matches set status = 'rejected', decided_at = now()
        where id = ${matchId} and status = 'pending'
      `;
    },

    async listToValidate(): Promise<OfferMatchRow[]> {
      return (await sql`
        select m.*, t.name as component_name, t.slug as component_slug, t.category as component_category
        from private.component_offer_matches m
        join ${TARGETS} t on t.id = coalesce(m.public_component_id, m.public_bundle_id)
        where m.decision = 'to-validate' and m.status = 'pending'
        order by t.name, m.score desc
      `) as OfferMatchRow[];
    },

    /** Matches accepted (by the reviewer or automatically), to carry to the
     * cloud: targets by slug, as cloud and local ids may differ. */
    async listAccepted(): Promise<OfferMatchRow[]> {
      return (await sql`
        select m.*, t.name as component_name, t.slug as component_slug, t.category as component_category
        from private.component_offer_matches m
        join ${TARGETS} t on t.id = coalesce(m.public_component_id, m.public_bundle_id)
        where m.status = 'accepted'
        order by t.slug, m.external_product_id
      `) as OfferMatchRow[];
    },

    /** Attached propeller and motor offers, lots of unknown content first:
     * the reviewer reads the listing and sets how many parts its price buys. */
    async listPackOffers(): Promise<PackOfferRow[]> {
      return (await sql`
        select o.id, c.brand || ' ' || c.model as component_name, c.slug as component_slug, cat.slug as component_category,
               o.external_product_id, o.price_amount, o.price_currency, o.product_url, o.pack_unit_count,
               coalesce(
                 (select m.title from private.component_offer_matches m
                   where m.public_component_id = o.public_component_id and m.external_product_id = o.external_product_id
                   order by m.created_at desc limit 1),
                 (select p.title from private.provider_products p
                   where p.provider = o.provider and p.external_product_id = o.external_product_id limit 1)
               ) as title
        from public.component_market_offers o
        join public.components c on c.id = o.public_component_id
        join public.component_categories cat on cat.id = c.category_id
        where cat.slug in ${sql([...PACK_UNIT_COUNT_CATEGORIES])} and c.catalog_status = 'active'
          and o.availability_status <> 'unavailable'
        order by o.pack_unit_count is not null, cat.slug, c.slug, o.price_amount::numeric
      `) as PackOfferRow[];
    },

    /** Null clears it (back to "lot content unknown"). */
    async setPackUnitCount(offerId: string, packUnitCount: number | null) {
      await sql`
        update public.component_market_offers o set pack_unit_count = ${packUnitCount}
        from public.components c join public.component_categories cat on cat.id = c.category_id
        where o.id = ${offerId} and c.id = o.public_component_id and cat.slug in ${sql([...PACK_UNIT_COUNT_CATEGORIES])}
      `;
    },

    async counts() {
      return (await sql`
        select decision, status, count(*)::int as count from private.component_offer_matches group by 1, 2 order by 1, 2
      `) as Array<{ decision: string; status: string; count: number }>;
    },
  };
}

export type OfferMatches = ReturnType<typeof createPostgresOfferMatches>;
