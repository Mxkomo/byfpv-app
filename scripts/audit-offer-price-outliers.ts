// Audit of the cloud's offer prices (src/server/offer-matching/offer-price-outliers.ts):
// every proposable offer more than 40 % away from the median of its item's
// other proposable offers, diagnosed with its listing as the SKU API reads it.
// Read-only on the cloud (public REST API, publishable key). Writes:
//   - the report (--report, Markdown);
//   - with --apply: the variant proposals for /review/offers in the LOCAL
//     database (pending, nothing attached), and the cloud withdrawal script
//     (--withdraw-out, one statement, prepared, applied nowhere).
// --also listing,listing: diagnose these listings even when within the threshold.
// --dump file.json: every diagnosis with its listing's title and variants, for a reviewer.
//
//   node --env-file=.env.local --conditions=react-server --import tsx scripts/audit-offer-price-outliers.ts \
//     --report docs/offer-price-outliers-YYYY-MM-DD.md [--withdraw-out scripts/cloud/….sql] [--also 1005…] [--apply]

import { writeFile } from "node:fs/promises";
import postgres from "postgres";
import { createAliExpressClient } from "../src/server/aliexpress/aliexpress-client";
import { loadAliExpressConfig } from "../src/server/aliexpress/aliexpress-config";
import { isAliExpressMissingSkuError } from "../src/server/aliexpress/aliexpress-errors";
import { withAliExpressCallLimitRetry } from "../src/server/aliexpress/aliexpress-retry";
import { variantSourceUrl } from "../src/server/aliexpress/aliexpress-sku";
import { createCloudGet } from "../src/server/offer-matching/catalog-offer-proposals";
import {
  type AuditOffer,
  diagnoseOutlier,
  findPriceOutliers,
  type ListingRead,
  median,
  offerUnitPrice,
  type OutlierDiagnosis,
  type PriceOutlier,
} from "../src/server/offer-matching/offer-price-outliers";
import { createPostgresVariantOfferProposals } from "../src/server/offer-matching/postgres-variant-offer-proposals";
import type { VariantItem } from "../src/server/offer-matching/variant-axes";
import { isLocalProductIngestionDatabase, loadProductIngestionDatabaseConfig } from "../src/server/product-ingestion/database-config";

const CALL_INTERVAL_MS = 2_500;
const PACK_CATEGORIES = new Set(["propeller", "motor"]);
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function arg(name: string) {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1]! : null;
}

const literal = (value: unknown) => (value === null || value === undefined ? "null" : `'${String(value).replace(/'/g, "''")}'`);
const pct = (value: number) => `${value > 0 ? "+" : ""}${Math.round(value * 100)} %`;
const eur = (value: number) => `${value.toFixed(2)} €`;

type Item = VariantItem & { kind: "component" | "bundle"; slug: string };
type Row = Record<string, unknown>;

async function main() {
  const report = arg("report");
  if (!report) throw new Error("--report <fichier.md> requis");
  const apply = process.argv.includes("--apply");
  const withdrawOut = arg("withdraw-out");
  const also = new Set((arg("also") ?? "").split(",").map((id) => id.trim()).filter(Boolean));
  const url = process.env.CLOUD_SUPABASE_URL;
  const key = process.env.CLOUD_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("CLOUD_SUPABASE_URL et CLOUD_SUPABASE_PUBLISHABLE_KEY sont requis.");
  const get = createCloudGet(url, key);
  const client = createAliExpressClient({ config: loadAliExpressConfig(process.env) });

  const [components, bundles, componentOffers, bundleOffers] = await Promise.all([
    get("components?select=id,slug,brand,model,specifications,catalog_status,component_categories(slug)&limit=10000"),
    get("component_bundles?select=id,slug,brand,model,catalog_status&limit=10000"),
    get("component_market_offers?select=public_component_id,external_product_id,offer_scope,product_url,price_amount,pack_unit_count,availability_status,provider,country_code&limit=10000"),
    get("component_bundle_market_offers?select=public_bundle_id,external_product_id,offer_scope,product_url,price_amount,availability_status,provider,country_code&limit=10000"),
  ]);
  const items = new Map<string, Item>();
  for (const row of components) {
    if (row.catalog_status !== "active") continue;
    const category = (row.component_categories as { slug?: string } | null)?.slug ?? "";
    items.set(`component ${row.id}`, { kind: "component", slug: String(row.slug), category, brand: String(row.brand), model: String(row.model), specifications: (row.specifications as Record<string, unknown>) ?? {} });
  }
  for (const row of bundles) {
    if (row.catalog_status !== "active") continue;
    items.set(`bundle ${row.id}`, { kind: "bundle", slug: String(row.slug), category: "fc-esc-stack", brand: String(row.brand), model: String(row.model), specifications: {} });
  }
  const itemBySlug = new Map([...items.values()].map((item) => [`${item.kind} ${item.slug}`, item]));
  const toOffer = (kind: "component" | "bundle", idColumn: string) => (row: Row): AuditOffer | null => {
    const item = items.get(`${kind} ${row[idColumn]}`);
    if (!item || row.provider !== "aliexpress" || row.country_code !== "FR" || row.availability_status === "unavailable") return null;
    const sku = /[?&]sku_id=(\d+)/.exec(String(row.product_url ?? ""))?.[1] ?? null;
    return {
      kind,
      slug: item.slug,
      externalProductId: String(row.external_product_id),
      offerScope: row.offer_scope === "variant" ? "variant" : "listing",
      skuId: row.offer_scope === "variant" ? sku : null,
      price: Number(row.price_amount),
      packUnitCount: typeof row.pack_unit_count === "number" ? row.pack_unit_count : null,
      availability: String(row.availability_status),
    };
  };
  const offers = [
    ...componentOffers.map(toOffer("component", "public_component_id")),
    ...bundleOffers.map(toOffer("bundle", "public_bundle_id")),
  ].filter((offer): offer is AuditOffer => offer !== null);

  const outliers = findPriceOutliers(offers);
  // Named listings diagnosed even within the threshold.
  for (const offer of offers) {
    if (!also.has(offer.externalProductId) || outliers.some((outlier) => outlier.offer === offer)) continue;
    const others = offers.filter((other) => other !== offer && other.kind === offer.kind && other.slug === offer.slug).map(offerUnitPrice);
    if (!others.length) continue;
    const reference = median(others);
    outliers.push({ offer, unitPrice: offerUnitPrice(offer), median: reference, deviation: (offerUnitPrice(offer) - reference) / reference, otherCount: others.length });
  }
  console.log(`${offers.length} offres proposables, ${outliers.length} à diagnostiquer`);

  const reads = new Map<string, ListingRead>();
  const readListing = async (productId: string, pause: boolean): Promise<ListingRead> => {
    if (pause) await sleep(CALL_INTERVAL_MS);
    try {
      const { result } = await withAliExpressCallLimitRetry(() => client.getProductSkusForMarket({ productId, marketContext: { countryCode: "FR" } }));
      return { status: "found", listing: result };
    } catch (error) {
      return { status: isAliExpressMissingSkuError(error) ? "missing" : "error" };
    }
  };
  const diagnosed: Array<{ outlier: PriceOutlier; item: Item; diagnosis: OutlierDiagnosis; title: string | null }> = [];
  for (const outlier of outliers) {
    const item = itemBySlug.get(`${outlier.offer.kind} ${outlier.offer.slug}`)!;
    const read = reads.get(outlier.offer.externalProductId) ?? (await readListing(outlier.offer.externalProductId, reads.size > 0));
    reads.set(outlier.offer.externalProductId, read);
    const diagnosis = diagnoseOutlier({ outlier, item, read });
    diagnosed.push({ outlier, item, diagnosis, title: read.status === "found" ? read.listing.title : null });
    console.log(`  ${diagnosis.action.padEnd(15)} ${outlier.offer.slug} ${outlier.offer.externalProductId} ${eur(outlier.offer.price)} (${pct(outlier.deviation)}) : ${diagnosis.note}`);
  }

  // Proposals (local database, pending) for "propose-variant".
  const proposed: string[] = [];
  if (apply) {
    const dbConfig = loadProductIngestionDatabaseConfig(process.env);
    if (!isLocalProductIngestionDatabase(dbConfig)) throw new Error("local database expected");
    const sql = postgres(dbConfig.databaseUrl, { max: 1 });
    try {
      const proposals = createPostgresVariantOfferProposals(sql);
      for (const { outlier, item, diagnosis } of diagnosed) {
        if (diagnosis.action !== "propose-variant" || !diagnosis.variant) continue;
        const read = reads.get(outlier.offer.externalProductId);
        if (read?.status !== "found") continue;
        const [local] = (await (item.kind === "component"
          ? sql`select id from public.components where slug = ${item.slug}`
          : sql`select id from public.component_bundles where slug = ${item.slug}`)) as Array<{ id: string }>;
        if (!local) {
          console.log(`  ! ${item.slug} absente de la base locale : pas de proposition`);
          continue;
        }
        await sleep(CALL_INTERVAL_MS);
        const variant = diagnosis.variant;
        const links = await client
          .generateAffiliateLinksForMarket({ sourceUrls: [variantSourceUrl(outlier.offer.externalProductId, variant.skuId)], marketContext: { countryCode: "FR" } })
          .catch(() => null);
        const inserted = await proposals.propose({
          publicComponentId: item.kind === "component" ? local.id : null,
          publicBundleId: item.kind === "bundle" ? local.id : null,
          externalProductId: outlier.offer.externalProductId,
          skuId: variant.skuId,
          countryCode: "FR",
          listingTitle: read.listing.title,
          variantLabel: variant.label,
          variantProperties: { ...variant.properties },
          variantImageUrl: variant.imageUrl,
          priceAmount: variant.salePrice,
          priceCurrency: variant.currency,
          affiliateUrl: links?.result[0]?.affiliateUrl ?? null,
          packUnitCount: PACK_CATEGORIES.has(item.category) ? variant.lot : null,
          source: "sold-in-listing",
          reason: `Audit des prix du ${new Date().toISOString().slice(0, 10)} : offre du cloud à ${eur(outlier.offer.price)} (${outlier.offer.offerScope === "listing" ? "niveau de l'annonce" : "niveau de la variante"}), ${pct(outlier.deviation)} de la médiane des autres offres (${eur(outlier.median)}) ; ${diagnosis.note}.`,
          skuSnapshot: { source: "aliexpress.affiliate.product.sku.detail.get", ship_to_country: "FR", target_language: "EN", ...read.listing },
          fetchedAt: new Date(),
        });
        proposed.push(`${item.slug} ${outlier.offer.externalProductId} « ${variant.label} »${inserted ? "" : " (déjà proposée)"}`);
      }
    } finally {
      await sql.end();
    }
  }

  // Cloud withdrawal script for "withdraw": a dead listing is only deleted; a
  // wrong pair (other edition, no variant of the item) is also recorded as a
  // rejected offer match so no search proposes it again.
  const withdrawals = diagnosed.filter(({ diagnosis }) => diagnosis.action === "withdraw");
  if (apply && withdrawOut && withdrawals.length) {
    const day = new Date().toISOString().slice(0, 10);
    const rows = withdrawals.map(({ outlier, diagnosis, title }) =>
      `    (${[outlier.offer.kind, outlier.offer.slug, outlier.offer.externalProductId, outlier.offer.price.toFixed(2), title, diagnosis.cause, diagnosis.note].map(literal).join(", ")})`,
    );
    const sqlText = `-- PREPARED, NOT APPLIED (local or cloud). Offers withdrawn after the price
-- audit of ${day} (docs/offer-price-outliers-${day}.md): ${withdrawals.length} offers far from the median of
-- their item's other offers whose listing is gone from the SKU API ("dead": deleted
-- only, it may come back) or is not the item ("other-edition",
-- "no-item-variant": deleted AND recorded as a rejected offer match, so no
-- search proposes the pair again). One statement (Supabase SQL Editor);
-- re-runnable: a second run reports "already gone".

with targets (kind, slug, external_product_id, published_price, title, cause, reason) as (
  values
${rows.join(",\n")}
),
items as (
  select t.*, c.id as component_id, b.id as bundle_id
  from targets t
  left join public.components c on t.kind = 'component' and c.slug = t.slug
  left join public.component_bundles b on t.kind = 'bundle' and b.slug = t.slug
),
deleted_component_offers as (
  delete from public.component_market_offers o using items i
  where i.component_id is not null and o.public_component_id = i.component_id
    and o.provider = 'aliexpress' and o.country_code = 'FR' and o.external_product_id = i.external_product_id
  returning i.slug, o.external_product_id
),
deleted_bundle_offers as (
  delete from public.component_bundle_market_offers o using items i
  where i.bundle_id is not null and o.public_bundle_id = i.bundle_id
    and o.provider = 'aliexpress' and o.country_code = 'FR' and o.external_product_id = i.external_product_id
  returning i.slug, o.external_product_id
),
rejected_component_pairs as (
  insert into private.component_offer_matches
    (public_component_id, provider, external_product_id, country_code, title, price_amount, price_currency,
     score, score_details, decision, status, decided_at)
  select i.component_id, 'aliexpress', i.external_product_id, 'FR', i.title, i.published_price, 'EUR', 0,
         jsonb_build_object('withdrawn', ${literal(day)}, 'audit', 'price-outliers', 'cause', i.cause, 'reason', i.reason), 'to-validate', 'rejected', now()
  from items i where i.component_id is not null and i.cause <> 'dead'
  on conflict (public_component_id, external_product_id, country_code) do update
    set status = 'rejected', decided_at = now(), score_details = private.component_offer_matches.score_details || excluded.score_details
  returning public_component_id
),
rejected_bundle_pairs as (
  insert into private.component_offer_matches
    (public_bundle_id, provider, external_product_id, country_code, title, price_amount, price_currency,
     score, score_details, decision, status, decided_at)
  select i.bundle_id, 'aliexpress', i.external_product_id, 'FR', i.title, i.published_price, 'EUR', 0,
         jsonb_build_object('withdrawn', ${literal(day)}, 'audit', 'price-outliers', 'cause', i.cause, 'reason', i.reason), 'to-validate', 'rejected', now()
  from items i where i.bundle_id is not null and i.cause <> 'dead'
  on conflict (public_bundle_id, external_product_id, country_code) do update
    set status = 'rejected', decided_at = now(), score_details = private.component_offer_matches.score_details || excluded.score_details
  returning public_bundle_id
)
select
  i.kind, i.slug, i.external_product_id, i.cause,
  case
    when i.component_id is null and i.bundle_id is null then 'MISSING: no item with this slug'
    when exists (select 1 from deleted_component_offers d where d.slug = i.slug and d.external_product_id = i.external_product_id)
      or exists (select 1 from deleted_bundle_offers d where d.slug = i.slug and d.external_product_id = i.external_product_id)
      then case when i.cause = 'dead' then 'deleted' else 'deleted, pair rejected' end
    else 'already gone'
  end as outcome,
  (select count(*) from rejected_component_pairs) + (select count(*) from rejected_bundle_pairs) as rejected_pairs_written
from items i
order by outcome, i.kind, i.slug;
`;
    await writeFile(withdrawOut, sqlText);
  }

  const dump = arg("dump");
  if (dump) {
    await writeFile(
      dump,
      JSON.stringify(
        diagnosed.map(({ outlier, item, diagnosis }) => {
          const read = reads.get(outlier.offer.externalProductId);
          return {
            ...outlier,
            item: `${item.brand} ${item.model}`,
            diagnosis: { cause: diagnosis.cause, action: diagnosis.action, note: diagnosis.note },
            title: read?.status === "found" ? read.listing.title : null,
            variants: read?.status === "found" ? read.listing.variants.map((variant) => `${variant.label} = ${variant.salePrice}`) : [],
          };
        }),
        null,
        2,
      ),
    );
  }
  const counts = new Map<string, number>();
  for (const { diagnosis } of diagnosed) counts.set(diagnosis.cause, (counts.get(diagnosis.cause) ?? 0) + 1);
  const lines = diagnosed.map(({ outlier, item, diagnosis }) =>
    `| ${diagnosis.action} | ${item.kind === "bundle" ? "stack" : "composant"} \`${item.slug}\` | \`${outlier.offer.externalProductId}\` | ${outlier.offer.offerScope === "listing" ? "**annonce**" : "variante"} | ${eur(outlier.offer.price)}${outlier.offer.packUnitCount && outlier.offer.packUnitCount > 1 ? ` (lot de ${outlier.offer.packUnitCount})` : ""} | ${eur(outlier.median)} (${outlier.otherCount}) | ${pct(outlier.deviation)} | ${diagnosis.cause} : ${diagnosis.note.replace(/\|/g, "/")} |`,
  );
  await writeFile(
    report,
    `# Audit des prix des offres (cloud, ${new Date().toISOString().slice(0, 10)})

Lecture seule du cloud (API publique) : ${offers.length} offres AliExpress proposables (les indisponibles,
masquées sur le site, sont exclues des deux côtés), comparées au prix unitaire (lot connu) à la
médiane des autres offres proposables de la même fiche. **${outliers.length}** s'en écartent de plus
de 40 %${also.size ? ` ou ont été demandées (${[...also].join(", ")})` : ""} ; chaque annonce relue par l'API SKU.

Causes : ${[...counts.entries()].map(([cause, count]) => `${cause} ${count}`).join(", ")}.

${apply ? `Propositions déposées dans /review/offers (en attente) : ${proposed.length}.\n${proposed.map((line) => `- ${line}`).join("\n")}\n\nRetraits préparés : ${withdrawals.length}${withdrawOut ? ` (\`${withdrawOut}\`)` : ""}.` : "Simulation : rien n'est déposé (relancer avec --apply)."}

| Action | Fiche | Annonce | Niveau | Prix | Médiane des autres (n) | Écart | Cause (API SKU) |
|---|---|---|---|---|---|---|---|
${lines.join("\n")}
`,
  );
  console.log(`\nRapport → ${report}${apply ? `, ${proposed.length} proposition(s), ${withdrawals.length} retrait(s)` : " (simulation)"}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
