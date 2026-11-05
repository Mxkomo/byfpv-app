// Targeted variant-level offer search for a few items (a reference build's
// unpriced lines), proposals in /review/offers. Two sources, both read with
// the SKU API and judged by the same rules as propose-variant-offers.ts
// (variant-axes.ts: right variant, no accessory, no FC or ESC alone for a
// stack, no other generation or title edition, lot size):
//   - the item's own offers (any availability: a listing the daily refresh
//     no longer reads may still answer the SKU API). A variant offer is
//     proposed again only when its variant is no longer judged the item
//     (rules tightened since it was validated: "MMCX-A" is angled);
//   - new listings found by the affiliate search (catalog-offer-proposals.ts
//     scoring, discarded ones dropped), never one already known for the item
//     (offer, match of any status, or variant proposal).
// Both are written with source 'replacement' (another listing of the item);
// the reason says which. For the lot categories (propellers, motors) only a
// variant whose lot is written is proposed, the cheapest for one build's
// units; elsewhere the cheapest variant judged the item.
// LOCAL database only; dry run unless --apply. A pair already proposed is
// never proposed again.
//
//   node --env-file=.env.local --conditions=react-server --import tsx scripts/find-variant-offers.ts \
//     --slugs a,b,c [--keep 8] [--apply]

import postgres from "postgres";
import { getBuilderRequiredUnitCount } from "../src/features/builder/builder-quantities";
import { createAliExpressClient } from "../src/server/aliexpress/aliexpress-client";
import { loadAliExpressConfig } from "../src/server/aliexpress/aliexpress-config";
import { isAliExpressMissingSkuError } from "../src/server/aliexpress/aliexpress-errors";
import { withAliExpressCallLimitRetry } from "../src/server/aliexpress/aliexpress-retry";
import { variantSourceUrl, type AliExpressSkuListing, type AliExpressSkuVariant } from "../src/server/aliexpress/aliexpress-sku";
import { findOfferProposals, OFFER_PROPOSAL_COUNTRY, type OfferProposalTarget } from "../src/server/offer-matching/catalog-offer-proposals";
import { PACK_UNIT_COUNT_CATEGORIES } from "../src/server/offer-matching/offer-pack-unit-count";
import { createPostgresVariantOfferProposals } from "../src/server/offer-matching/postgres-variant-offer-proposals";
import { judgeVariantForOffer, otherTitleEditions, pickItemVariant, statedItemAxes, variantLotSize } from "../src/server/offer-matching/variant-axes";
import { isLocalProductIngestionDatabase, loadProductIngestionDatabaseConfig } from "../src/server/product-ingestion/database-config";

const CALL_INTERVAL_MS = 2_500;
const PAGE_SIZE = 50;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function arg(name: string) {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1]! : null;
}

type Target = OfferProposalTarget & {
  /** Offers of the item; skuId/variantLabel for a variant offer. */
  offers: Array<{ listing: string; price: string | null; availability: string; packUnitCount: number | null; skuId: string | null; variantLabel: string | null }>;
};

type Candidate = { listing: string; origin: "offer" | "search"; note: string; packUnitCount: number | null; skuId: string | null };

/** The variant to offer: for a lot category, the cheapest for one build among
 * the variants judged the item whose lot is written; else pickItemVariant. */
function chooseVariant(target: Target, variants: readonly AliExpressSkuVariant[], packUnitCount: number | null) {
  const item = { category: target.category, brand: target.brand, model: target.model, specifications: target.specifications };
  if (!PACK_UNIT_COUNT_CATEGORIES.has(target.category)) {
    const variant = pickItemVariant(item, variants, packUnitCount);
    return variant ? { variant, lot: variantLotSize(target.category, variant.label) } : null;
  }
  const need = getBuilderRequiredUnitCount(target.category);
  const priced = variants
    .filter((variant) => variant.salePrice !== null && Number(variant.salePrice) > 0)
    .filter((variant) => judgeVariantForOffer(item, variant.label, packUnitCount).verdict === "match")
    .map((variant) => ({ variant, lot: packUnitCount ?? variantLotSize(target.category, variant.label) }))
    .filter((entry): entry is { variant: AliExpressSkuVariant; lot: number } => entry.lot !== null)
    .sort((a, b) => Math.ceil(need / a.lot) * Number(a.variant.salePrice) - Math.ceil(need / b.lot) * Number(b.variant.salePrice));
  return priced[0] ?? null;
}

async function main() {
  const apply = process.argv.includes("--apply");
  const keep = Number(arg("keep") ?? "8");
  const slugs = (arg("slugs") ?? "").split(",").map((slug) => slug.trim()).filter(Boolean);
  if (slugs.length === 0) throw new Error("--slugs requis");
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

  try {
    const targets = (await sql`
      with targets as (
        select 'component' as kind, c.id, c.slug, cat.slug as category, c.brand, c.model, c.specifications
        from public.components c join public.component_categories cat on cat.id = c.category_id
        where c.slug = any(${slugs})
        union all
        select 'bundle', b.id, b.slug, 'fc-esc-stack', b.brand, b.model, '{}'::jsonb
        from public.component_bundles b where b.slug = any(${slugs})
      ),
      offers as (
        select o.public_component_id as target_id, o.external_product_id, o.offer_scope, o.price_amount, o.availability_status, o.pack_unit_count,
               v.external_variant_id as sku_id, v.attributes as variant_attributes
        from public.component_market_offers o left join private.provider_product_variants v on v.id = o.provider_variant_id
        where o.country_code = ${OFFER_PROPOSAL_COUNTRY}
        union all
        select o.public_bundle_id, o.external_product_id, o.offer_scope, o.price_amount, o.availability_status, null,
               v.external_variant_id, v.attributes
        from public.component_bundle_market_offers o left join private.provider_product_variants v on v.id = o.provider_variant_id
        where o.country_code = ${OFFER_PROPOSAL_COUNTRY}
      ),
      known as (
        select target_id, external_product_id from offers
        union select coalesce(public_component_id, public_bundle_id), external_product_id from private.component_offer_matches
        union select coalesce(public_component_id, public_bundle_id), external_product_id from private.component_offer_variant_proposals
      )
      select t.kind, t.id, t.slug, t.category, t.brand, t.model, t.specifications,
             (select coalesce(array_agg(k.external_product_id), '{}') from known k where k.target_id = t.id) as "knownExternalIds",
             (select min(o.price_amount::numeric)::text from offers o where o.target_id = t.id) as "lastKnownPrice",
             (select coalesce(json_agg(json_build_object('listing', o.external_product_id, 'price', o.price_amount,
                       'availability', o.availability_status, 'packUnitCount', o.pack_unit_count, 'skuId', o.sku_id,
                       'variantLabel', (select string_agg(value, ' ') from jsonb_each_text(o.variant_attributes)))), '[]')
              from offers o where o.target_id = t.id and o.external_product_id ~ '^[0-9]+$') as offers
      from targets t order by t.slug
    `) as Target[];
    const unknown = slugs.filter((slug) => !targets.some((target) => target.slug === slug));
    if (unknown.length) console.log(`Absentes de la base locale : ${unknown.join(", ")}`);

    const search = async (keywords: string, operation: Parameters<typeof client.searchProductRecordsForMarket>[1]) =>
      (await politely(() => client.searchProductRecordsForMarket({ keywords, page: 1, pageSize: PAGE_SIZE, marketContext: { countryCode: OFFER_PROPOSAL_COUNTRY } }, operation))).result;

    let proposed = 0;
    for (const target of targets) {
      console.log(`\n${target.category} ${target.slug} (${target.offers.length} offre(s) d'annonce, dernier prix connu ${target.lastKnownPrice ?? "—"} €)`);
      const found = await findOfferProposals(target, search, { keep });
      for (const error of found.errors) console.log(`  ! ${error}`);
      const candidates: Candidate[] = [
        ...target.offers.map((offer) => ({
          listing: offer.listing,
          origin: "offer" as const,
          note: offer.skuId
            ? `offre de variante existante « ${offer.variantLabel ?? offer.skuId} » (${offer.availability}, ${offer.price ?? "—"} €)`
            : `offre d'annonce existante (${offer.availability}, ${offer.price ?? "—"} €)`,
          packUnitCount: offer.packUnitCount,
          skuId: offer.skuId,
        })),
        ...found.proposals.map((proposal) => ({
          listing: proposal.externalProductId,
          origin: "search" as const,
          note: `nouvelle annonce, recherche ciblée (score ${proposal.score.toFixed(2)}, ${proposal.decision}${proposal.via === "hot" ? ", hot products" : ""})`,
          packUnitCount: null,
          skuId: null,
        })),
      ];
      if (candidates.length === 0) console.log("  · aucune annonce candidate");

      for (const candidate of candidates) {
        const label = `${candidate.listing} — ${candidate.note}`;
        let listing: AliExpressSkuListing;
        const fetchedAt = new Date();
        try {
          listing = (await politely(() => client.getProductSkusForMarket({ productId: candidate.listing, marketContext: { countryCode: OFFER_PROPOSAL_COUNTRY } }))).result;
        } catch (error) {
          console.log(`  · ${label} : ${isAliExpressMissingSkuError(error) ? "inconnue de l'API SKU (annonce retirée)" : `illisible (${error instanceof Error ? error.message : String(error)})`}`);
          continue;
        }
        const item = { category: target.category, brand: target.brand, model: target.model, specifications: target.specifications };
        const editions = otherTitleEditions(item, listing.title);
        if (editions.length) {
          console.log(`  · ${label} : le titre dit « ${editions.join(", ")} », pas la fiche`);
          continue;
        }
        const chosen = chooseVariant(target, listing.variants, candidate.packUnitCount);
        if (!chosen) {
          const judged = listing.variants.map((variant) => `« ${variant.label} » ${variant.salePrice ?? "—"} → ${judgeVariantForOffer(item, variant.label, candidate.packUnitCount).verdict}`);
          console.log(`  · ${label} : aucune variante identifiable comme la fiche${PACK_UNIT_COUNT_CATEGORIES.has(target.category) ? " avec un lot écrit" : ""}\n      ${judged.slice(0, 8).join("\n      ")}`);
          continue;
        }
        const { variant, lot } = chosen;
        if (candidate.skuId === variant.skuId) {
          console.log(`  = ${label} : déjà au prix de la bonne variante`);
          continue;
        }
        const axes = statedItemAxes(item, variant.label);
        const uncertain = axes.length === 0 && listing.variants.length > 1;
        const reason = [
          candidate.skuId
            ? `L'offre de variante validée (« ${candidate.note.match(/« (.*) »/)?.[1] ?? candidate.skuId} ») n'est plus jugée la fiche par les règles du ${fetchedAt.toISOString().slice(0, 10)} : à remplacer par cette variante de la même annonce.`
            : candidate.origin === "offer"
            ? `Offre d'annonce de la fiche (${candidate.note.replace(/^offre d'annonce existante /, "")}) : à passer au prix de la variante, lu par l'API SKU le ${fetchedAt.toISOString().slice(0, 10)}.`
            : `Nouvelle annonce trouvée par la recherche ciblée du ${fetchedAt.toISOString().slice(0, 10)} (${candidate.note.replace(/^nouvelle annonce, recherche ciblée /, "")}) pour un build de référence.`,
          listing.variants.length === 1 ? "Une seule variante." : null,
          axes.length ? `Variante reconnue par : ${axes.join(", ")}.` : null,
          uncertain ? "À VÉRIFIER : la variante n'écrit aucun axe de la fiche (couleur, lettre…) ; c'est la moins chère de celles que rien n'exclut." : null,
          lot !== null && PACK_UNIT_COUNT_CATEGORIES.has(target.category) ? `Lot de ${lot} écrit par la variante.` : null,
        ]
          .filter(Boolean)
          .join(" ");
        console.log(`  + ${label} : « ${variant.label} » ${variant.salePrice} ${variant.currency}${lot ? ` (lot de ${lot})` : ""}${uncertain ? "  [à vérifier]" : ""}\n      « ${(listing.title ?? "").slice(0, 100)} »`);
        if (!apply) continue;
        let affiliateUrl: string | null = null;
        try {
          const links = await politely(() =>
            client.generateAffiliateLinksForMarket({ sourceUrls: [variantSourceUrl(candidate.listing, variant.skuId)], marketContext: { countryCode: OFFER_PROPOSAL_COUNTRY } }),
          );
          affiliateUrl = links.result[0]?.affiliateUrl ?? null;
        } catch {
          console.log("    ! lien affilié non généré : le relecteur le verra vide");
        }
        const inserted = await proposals.propose({
          publicComponentId: target.kind === "component" ? target.id : null,
          publicBundleId: target.kind === "bundle" ? target.id : null,
          externalProductId: candidate.listing,
          skuId: variant.skuId,
          countryCode: OFFER_PROPOSAL_COUNTRY,
          listingTitle: listing.title,
          variantLabel: variant.label,
          variantProperties: { ...variant.properties },
          variantImageUrl: variant.imageUrl,
          priceAmount: variant.salePrice,
          priceCurrency: variant.currency,
          affiliateUrl,
          packUnitCount: PACK_UNIT_COUNT_CATEGORIES.has(target.category) ? lot : null,
          source: "replacement",
          reason,
          skuSnapshot: { source: "aliexpress.affiliate.product.sku.detail.get", ship_to_country: OFFER_PROPOSAL_COUNTRY, target_language: "EN", ...listing },
          fetchedAt,
        });
        if (inserted) proposed += 1;
        else console.log("    = déjà proposée");
      }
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
