// Variant-level offer proposals for /review/offers (SKU API), for the items
// whose offer was withdrawn by the variant price audit
// (scripts/cloud/withdraw-offers-variant-audit-2026-11-05.sql):
//   sold-in-listing  the withdrawn listing itself, when it does sell the
//                    item's variant (its published price was another one's);
//   replacement      the other listings already attached to the same item,
//                    to be priced at the item's own variant.
// The item's variant is the cheapest one judged "match" (variant-axes.ts);
// none identifiable → no proposal (the offer stays at listing level, shown as
// a "from" price). Each proposed variant gets its own affiliate link
// (link.generate on ?sku_id=, one call per variant).
// LOCAL database only; dry run unless --apply. A pair already proposed (any
// status) is never proposed again.
//
//   node --env-file=.env.local --import tsx scripts/propose-variant-offers.ts \
//     [--cache <dir>] [--apply]
// --cache: SKU answers of scripts/audit-offer-variant-prices.ts, reused when
// present (a missing one is fetched: one call every 2.5 s, ApiCallLimit retried).

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import postgres from "postgres";
import { createAliExpressClient } from "../src/server/aliexpress/aliexpress-client";
import { loadAliExpressConfig } from "../src/server/aliexpress/aliexpress-config";
import { isAliExpressMissingSkuError } from "../src/server/aliexpress/aliexpress-errors";
import { withAliExpressCallLimitRetry } from "../src/server/aliexpress/aliexpress-retry";
import { variantSourceUrl, type AliExpressSkuListing } from "../src/server/aliexpress/aliexpress-sku";
import { PACK_UNIT_COUNT_CATEGORIES } from "../src/server/offer-matching/offer-pack-unit-count";
import { createPostgresVariantOfferProposals, type VariantOfferProposalSource } from "../src/server/offer-matching/postgres-variant-offer-proposals";
import { otherTitleEditions, pickItemVariant, statedItemAxes, variantLotSize } from "../src/server/offer-matching/variant-axes";
import { isLocalProductIngestionDatabase, loadProductIngestionDatabaseConfig } from "../src/server/product-ingestion/database-config";

const CALL_INTERVAL_MS = 2_500;
const COUNTRY = "FR" as const;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function arg(name: string) {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1]! : null;
}

type Pair = {
  kind: "component" | "bundle";
  targetId: string;
  slug: string;
  category: string;
  brand: string;
  model: string;
  specifications: Record<string, unknown>;
  listing: string;
  source: VariantOfferProposalSource;
  withdrawnReason: string | null;
  offerScope: "listing" | "variant" | null;
  offerPrice: string | null;
  packUnitCount: number | null;
};

type CachedAnswer = { status: "found"; fetchedAt: string; listing: AliExpressSkuListing } | { status: "missing" | "error"; fetchedAt: string };

async function loadPairs(sql: postgres.Sql): Promise<Pair[]> {
  return (await sql`
    with targets as (
      select c.id, 'component' as kind, c.slug, cat.slug as category, c.brand, c.model, c.specifications
      from public.components c join public.component_categories cat on cat.id = c.category_id
      union all
      select b.id, 'bundle', b.slug, 'fc-esc-stack', b.brand, b.model, '{}'::jsonb from public.component_bundles b
    ),
    withdrawn as (
      select coalesce(m.public_component_id, m.public_bundle_id) as target_id, m.external_product_id as listing,
             m.score_details ->> 'reason' as reason
      from private.component_offer_matches m
      where m.status = 'rejected' and m.score_details ? 'withdrawn' and m.country_code = ${COUNTRY}
    ),
    offers as (
      select o.public_component_id as target_id, o.external_product_id as listing, o.offer_scope, o.price_amount, o.pack_unit_count
      from public.component_market_offers o
      where o.provider = 'aliexpress' and o.country_code = ${COUNTRY} and o.availability_status <> 'unavailable'
      union all
      select o.public_bundle_id, o.external_product_id, o.offer_scope, o.price_amount, null
      from public.component_bundle_market_offers o
      where o.provider = 'aliexpress' and o.country_code = ${COUNTRY} and o.availability_status <> 'unavailable'
    )
    select t.kind, t.id as "targetId", t.slug, t.category, t.brand, t.model, t.specifications,
           w.listing, 'sold-in-listing' as source, w.reason as "withdrawnReason",
           null as "offerScope", null as "offerPrice", null::int as "packUnitCount"
    from withdrawn w join targets t on t.id = w.target_id
    union all
    select t.kind, t.id, t.slug, t.category, t.brand, t.model, t.specifications,
           o.listing, 'replacement', null, o.offer_scope, o.price_amount, o.pack_unit_count
    from offers o join targets t on t.id = o.target_id
    where o.target_id in (select target_id from withdrawn) and o.listing ~ '^[0-9]+$'
    order by 3, 7
  `) as Pair[];
}

async function main() {
  const apply = process.argv.includes("--apply");
  const cacheDir = arg("cache");
  const config = loadProductIngestionDatabaseConfig(process.env);
  if (!isLocalProductIngestionDatabase(config)) throw new Error("local database expected");
  const sql = postgres(config.databaseUrl, { max: 1 });
  const proposals = createPostgresVariantOfferProposals(sql);
  const client = createAliExpressClient({ config: loadAliExpressConfig(process.env) });
  let lastCallAt = 0;
  const politely = async <T>(call: () => Promise<T>) => {
    const wait = lastCallAt + CALL_INTERVAL_MS - Date.now();
    if (wait > 0) await sleep(wait);
    lastCallAt = Date.now();
    return withAliExpressCallLimitRetry(call, { onPause: (ms) => console.log(`  … ApiCallLimit : pause de ${ms / 1000} s`) });
  };

  const answers = new Map<string, CachedAnswer>();
  async function skus(listing: string): Promise<CachedAnswer> {
    const known = answers.get(listing);
    if (known) return known;
    if (cacheDir) {
      try {
        const cached = JSON.parse(await readFile(path.join(cacheDir, `${listing}.json`), "utf8")) as CachedAnswer;
        if (cached.status !== "error") {
          answers.set(listing, cached);
          return cached;
        }
      } catch {
        // not cached: fetched below
      }
    }
    const fetchedAt = new Date().toISOString();
    let answer: CachedAnswer;
    try {
      const { result } = await politely(() => client.getProductSkusForMarket({ productId: listing, marketContext: { countryCode: COUNTRY } }));
      answer = { status: "found", fetchedAt, listing: result };
    } catch (error) {
      answer = { status: isAliExpressMissingSkuError(error) ? "missing" : "error", fetchedAt };
    }
    answers.set(listing, answer);
    if (cacheDir) {
      await mkdir(cacheDir, { recursive: true });
      await writeFile(path.join(cacheDir, `${listing}.json`), JSON.stringify(answer, null, 2));
    }
    return answer;
  }

  try {
    const pairs = await loadPairs(sql);
    console.log(`${pairs.length} paires fiche ↔ annonce (${pairs.filter((pair) => pair.source === "sold-in-listing").length} retirées, ${pairs.filter((pair) => pair.source === "replacement").length} de remplacement)`);
    let proposed = 0;
    for (const pair of pairs) {
      const label = `${pair.slug} ← ${pair.listing} (${pair.source === "sold-in-listing" ? "annonce retirée" : "remplacement"})`;
      if (pair.offerScope === "variant") {
        console.log(`  = ${label} : déjà au niveau de la variante`);
        continue;
      }
      const answer = await skus(pair.listing);
      if (answer.status !== "found") {
        console.log(`  · ${label} : annonce ${answer.status === "missing" ? "inconnue de l'API SKU" : "illisible"}, reste au niveau de l'annonce`);
        continue;
      }
      const item = { category: pair.category, brand: pair.brand, model: pair.model, specifications: pair.specifications };
      const titleEditions = otherTitleEditions(item, answer.listing.title);
      if (titleEditions.length) {
        console.log(`  · ${label} : le titre de l'annonce dit « ${titleEditions.join(", ")} », pas la fiche`);
        continue;
      }
      // One variant only: its price IS the listing's, nothing to gain.
      if (pair.source === "replacement" && answer.listing.variants.length < 2) {
        console.log(`  = ${label} : une seule variante, reste au niveau de l'annonce`);
        continue;
      }
      const variant = pickItemVariant(item, answer.listing.variants, pair.packUnitCount);
      if (!variant) {
        console.log(`  · ${label} : aucune variante identifiable comme la fiche`);
        continue;
      }
      const axes = statedItemAxes(item, variant.label);
      const uncertain = axes.length === 0 && answer.listing.variants.length > 1;
      const lot = PACK_UNIT_COUNT_CATEGORIES.has(pair.category) ? variantLotSize(pair.category, variant.label) : null;
      const reason = [
        pair.source === "sold-in-listing"
          ? `Offre d'annonce retirée le 2026-11-05 (${pair.withdrawnReason ?? "prix d'une autre variante"}) ; la fiche est vendue dans l'annonce.`
          : `Autre annonce de la fiche, au niveau de l'annonce à ${pair.offerPrice ?? "—"} € : à passer au prix de la variante de la fiche.`,
        axes.length ? `Variante reconnue par : ${axes.join(", ")}.` : null,
        uncertain ? "À VÉRIFIER : la variante n'écrit aucun axe de la fiche (couleur, lettre…) ; c'est la moins chère de celles que rien n'exclut." : null,
      ]
        .filter(Boolean)
        .join(" ");
      console.log(`  + ${label} : « ${variant.label} » ${variant.salePrice} ${variant.currency}${lot ? ` (lot de ${lot})` : ""}${uncertain ? "  [à vérifier]" : ""}`);
      if (!apply) continue;
      let affiliateUrl: string | null = null;
      try {
        const links = await politely(() =>
          client.generateAffiliateLinksForMarket({ sourceUrls: [variantSourceUrl(pair.listing, variant.skuId)], marketContext: { countryCode: COUNTRY } }),
        );
        affiliateUrl = links.result[0]?.affiliateUrl ?? null;
      } catch {
        console.log(`    ! lien affilié non généré : le relecteur le verra vide`);
      }
      const inserted = await proposals.propose({
        publicComponentId: pair.kind === "component" ? pair.targetId : null,
        publicBundleId: pair.kind === "bundle" ? pair.targetId : null,
        externalProductId: pair.listing,
        skuId: variant.skuId,
        countryCode: COUNTRY,
        listingTitle: answer.listing.title,
        variantLabel: variant.label,
        variantProperties: { ...variant.properties },
        variantImageUrl: variant.imageUrl,
        priceAmount: variant.salePrice,
        priceCurrency: variant.currency,
        affiliateUrl,
        packUnitCount: lot,
        source: pair.source,
        reason,
        skuSnapshot: { source: "aliexpress.affiliate.product.sku.detail.get", ship_to_country: COUNTRY, target_language: "EN", ...answer.listing },
        fetchedAt: new Date(answer.fetchedAt),
      });
      if (inserted) proposed += 1;
      else console.log(`    = déjà proposée`);
    }
    console.log(apply ? `\n${proposed} proposition(s) enregistrée(s) pour /review/offers.` : "\nSimulation : rien n'est écrit (relancer avec --apply).");
  } finally {
    await sql.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
