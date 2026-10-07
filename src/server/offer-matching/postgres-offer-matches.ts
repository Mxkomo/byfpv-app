// Offer matches of published components (private.component_offer_matches)
// and their attachment to the public catalog (public.component_market_offers,
// offer_scope 'listing': the listing's price, SKU unknown).

import type { Sql } from "postgres";

export type OfferMatchRow = {
  id: string;
  public_component_id: string;
  component_name: string;
  component_slug: string;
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
  decision: "auto" | "to-validate";
  status: "pending" | "accepted" | "rejected";
};

export function createPostgresOfferMatches(sql: Sql) {
  async function attach(matchId: string) {
    await sql.begin(async (transaction) => {
      const [match] = (await transaction`
        select * from private.component_offer_matches where id = ${matchId} for update
      `) as Array<Omit<OfferMatchRow, "component_name" | "component_slug">>;
      if (!match) throw new Error("rapprochement introuvable");
      await transaction`
        insert into public.component_market_offers
          (public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code,
           availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at)
        values (${match.public_component_id}, 'aliexpress', ${match.external_product_id}, 'listing', null, ${match.country_code},
                'available', ${match.price_amount}, ${match.price_currency}, ${match.product_url}, ${match.affiliate_url}, now(), now())
        on conflict (public_component_id, external_product_id, country_code) do nothing
      `;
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
        select m.*, c.brand || ' ' || c.model as component_name, c.slug as component_slug
        from private.component_offer_matches m join public.components c on c.id = m.public_component_id
        where m.decision = 'to-validate' and m.status = 'pending'
        order by c.brand, c.model, m.score desc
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
