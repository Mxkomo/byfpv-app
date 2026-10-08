// Offer matches of published components and FC+ESC stacks
// (private.component_offer_matches) and their attachment to the public
// catalog (public.component_market_offers or, for a stack,
// public.component_bundle_market_offers; offer_scope 'listing': the
// listing's price, SKU unknown).

import type { Sql } from "postgres";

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
        await transaction`
          insert into public.component_market_offers
            (public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code,
             availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at)
          values (${match.public_component_id}, 'aliexpress', ${match.external_product_id}, 'listing', null, ${match.country_code},
                  'unknown', ${match.price_amount}, ${match.price_currency}, ${match.product_url}, ${match.affiliate_url}, now(), now())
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

    async counts() {
      return (await sql`
        select decision, status, count(*)::int as count from private.component_offer_matches group by 1, 2 order by 1, 2
      `) as Array<{ decision: string; status: string; count: number }>;
    },
  };
}

export type OfferMatches = ReturnType<typeof createPostgresOfferMatches>;
