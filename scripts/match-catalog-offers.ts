// AliExpress listings for catalog items (components and FC+ESC stacks) that
// have no proposable offer: search through the affiliate API (market FR,
// EUR), score each listing (src/server/offer-matching), keep the best ones.
// "auto" matches (the listing names exactly the item) are attached at once at
// the LISTING level; "to-validate" ones wait for the reviewer in
// /review/offers. Nothing uncertain is ever attached without the reviewer.
// LOCAL database only (the cloud is read, never written: carry the accepted
// matches with scripts/export-offer-matches-cloud-sql.ts). Dry run unless
// --apply.
//
// Targets:
//   --slugs a,b,c          explicit slugs (components or stacks);
//   --without-cloud-offers every active cloud item without a proposable FR
//                          offer, read with the cloud publishable key
//                          (CLOUD_SUPABASE_URL, CLOUD_SUPABASE_PUBLISHABLE_KEY).
// Listings already attached to the item (any status) are skipped: a dead one
// comes back by itself through the daily refresh when AliExpress serves it
// again.
//
//   node --env-file=.env.local --conditions=react-server --import tsx scripts/match-catalog-offers.ts \
//     (--slugs … | --without-cloud-offers) [--apply] [--keep 3]

import postgres from "postgres";
import { createAliExpressClient } from "../src/server/aliexpress/aliexpress-client";
import { loadAliExpressConfig } from "../src/server/aliexpress/aliexpress-config";
import { scoreAntennaListing } from "../src/server/offer-matching/antenna-offer-matching";
import { scoreCatalogListing, withPriceCheck } from "../src/server/offer-matching/catalog-offer-matching";
import { createPostgresOfferMatches } from "../src/server/offer-matching/postgres-offer-matches";
import { isLocalProductIngestionDatabase, loadProductIngestionDatabaseConfig } from "../src/server/product-ingestion/database-config";
import { normalizeProviderProductReviewPrice } from "../src/server/provider-product-review/provider-product-review-price";
import { parseFrequencyBandGhz } from "../src/features/compatibility/parse-frequency-band";
import { parseSpecQuote } from "../src/server/spec-quote-parsing/spec-quote-parsers";

const RATE_LIMIT_DELAY_MS = 1000;
const COUNTRY = "FR" as const;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// What the part is, appended to the broadest search.
const CATEGORY_NOUN: Record<string, string> = {
  motor: "motor",
  battery: "lipo battery",
  esc: "esc",
  frame: "frame",
  "gps-module": "gps",
  "fpv-camera": "camera",
  buzzer: "buzzer",
  "flight-controller": "flight controller",
  "fc-esc-stack": "stack",
  "video-antenna": "antenna",
  "video-transmitter": "vtx",
  "radio-receiver": "receiver",
  propeller: "propeller",
};

type Target = {
  kind: "component" | "bundle";
  id: string;
  slug: string;
  category: string;
  brand: string;
  model: string;
  specifications: Record<string, unknown>;
  knownExternalIds: string[];
  /** Lowest price of the item's existing offers (any status), as a reference. */
  lastKnownPrice: string | null;
};

function arg(name: string) {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1]! : null;
}

// Search keywords, most precise first: the full name, then brand + family
// words (no connector, polarization, band, length, angle: long queries return
// nothing), then the same + what the part is.
function keywordVariants(target: Target) {
  const brand = /^g[ée]n[ée]rique$/i.test(target.brand) ? "" : target.brand;
  const full = `${brand} ${target.model}`.replace(/°/g, "").replace(/\s+/g, " ").trim();
  const family = target.model
    .split(/\s+/)
    .filter((word) => !/^(?:mmcx|sma|rp-sma|u\.fl|rhcp|lhcp|linear|stack)$/i.test(word) && !/^\d+(?:\.\d+)?(?:g|ghz|mm|°|dbi)?$/i.test(word))
    .join(" ");
  const noun = CATEGORY_NOUN[target.category] ?? "";
  return [...new Set([full, `${brand} ${family}`.trim(), `${brand} ${family} ${noun}`.trim()])].filter(Boolean);
}

function single(field: "connector" | "polarization", text: unknown) {
  if (typeof text !== "string") return null;
  const parsed = parseSpecQuote(field, text);
  return parsed.kind === "value" ? (parsed.value as string) : null;
}

function scorer(target: Target) {
  if (target.category === "video-antenna") {
    const connector = single("connector", target.specifications.connector_type);
    const polarization = single("polarization", target.specifications.polarization);
    const ghz = typeof target.specifications.frequency_band === "string" ? parseFrequencyBandGhz(target.specifications.frequency_band) : null;
    const band = ghz ? { minMhz: Math.round(ghz.minGhz * 1000), maxMhz: Math.round(ghz.maxGhz * 1000) } : null;
    if (connector && polarization) return (title: string) => scoreAntennaListing({ brand: target.brand, model: target.model, connector, polarization, band }, title);
  }
  const maxProp = Number(target.specifications.max_prop_size_inches);
  const item = { category: target.category, brand: target.brand, model: target.model, maxPropSizeInches: Number.isFinite(maxProp) && maxProp > 0 ? maxProp : null };
  return (title: string) => scoreCatalogListing(item, title);
}

/** Active cloud items without a proposable FR offer (public API, read only). */
async function cloudSlugsWithoutOffers() {
  const url = process.env.CLOUD_SUPABASE_URL;
  const key = process.env.CLOUD_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("CLOUD_SUPABASE_URL et CLOUD_SUPABASE_PUBLISHABLE_KEY sont requis.");
  const get = async (path: string) => {
    const response = await fetch(`${url}/rest/v1/${path}`, { headers: { apikey: key, authorization: `Bearer ${key}` } });
    if (!response.ok) throw new Error(`${path} : HTTP ${response.status}`);
    return (await response.json()) as Array<Record<string, string | null>>;
  };
  const proposable = (offer: Record<string, string | null>) =>
    offer.country_code === COUNTRY && offer.availability_status !== "unavailable" && offer.price_amount !== null;
  const [components, componentOffers, bundles, bundleOffers] = await Promise.all([
    get("components?select=id,slug&catalog_status=eq.active&limit=10000"),
    get("component_market_offers?select=public_component_id,country_code,availability_status,price_amount&limit=10000"),
    get("component_bundles?select=id,slug&catalog_status=eq.active&limit=10000"),
    get("component_bundle_market_offers?select=public_bundle_id,country_code,availability_status,price_amount&limit=10000"),
  ]);
  const offered = new Set([
    ...componentOffers.filter(proposable).map((offer) => offer.public_component_id),
    ...bundleOffers.filter(proposable).map((offer) => offer.public_bundle_id),
  ]);
  return [...components, ...bundles].filter((item) => !offered.has(item.id!)).map((item) => item.slug!);
}

async function main() {
  const apply = process.argv.includes("--apply");
  const keep = Number(arg("keep") ?? "3");
  const slugs = process.argv.includes("--without-cloud-offers")
    ? await cloudSlugsWithoutOffers()
    : (arg("slugs") ?? "").split(",").map((slug) => slug.trim()).filter(Boolean);
  if (slugs.length === 0) throw new Error("--slugs ou --without-cloud-offers requis (aucune cible)");
  const dbConfig = loadProductIngestionDatabaseConfig(process.env);
  if (!isLocalProductIngestionDatabase(dbConfig)) throw new Error("local database expected");
  const sql = postgres(dbConfig.databaseUrl, { max: 1 });
  const client = createAliExpressClient({ config: loadAliExpressConfig(process.env) });
  const matches = createPostgresOfferMatches(sql);

  try {
    const targets = (await sql`
      select 'component' as kind, c.id, c.slug, cat.slug as category, c.brand, c.model, c.specifications,
             coalesce(array_agg(o.external_product_id) filter (where o.id is not null), '{}') as "knownExternalIds",
             min(o.price_amount::numeric)::text as "lastKnownPrice"
      from public.components c
      join public.component_categories cat on cat.id = c.category_id
      left join public.component_market_offers o on o.public_component_id = c.id
      where c.slug = any(${slugs})
      group by c.id, cat.slug
      union all
      select 'bundle', b.id, b.slug, 'fc-esc-stack', b.brand, b.model, '{}'::jsonb,
             coalesce(array_agg(o.external_product_id) filter (where o.id is not null), '{}'),
             min(o.price_amount::numeric)::text
      from public.component_bundles b
      left join public.component_bundle_market_offers o on o.public_bundle_id = b.id
      where b.slug = any(${slugs})
      group by b.id
      order by 4, 3
    `) as Target[];
    const unknown = slugs.filter((slug) => !targets.some((target) => target.slug === slug));
    console.log(`${targets.length} cibles${unknown.length ? ` (absentes de la base locale : ${unknown.join(", ")})` : ""}`);

    const tally = { auto: 0, "to-validate": 0, none: 0, errors: 0 };
    for (const [index, target] of targets.entries()) {
      if (index > 0) await sleep(RATE_LIMIT_DELAY_MS);
      const score = scorer(target);
      const byId = new Map<string, Awaited<ReturnType<typeof client.searchProductRecordsForMarket>>["result"][number]>();
      let failed = false;
      for (const [attempt, keywords] of keywordVariants(target).entries()) {
        if (byId.size >= 10) break;
        if (attempt > 0) await sleep(RATE_LIMIT_DELAY_MS);
        try {
          const found = (await client.searchProductRecordsForMarket({ keywords, page: 1, pageSize: 20, marketContext: { countryCode: COUNTRY } })).result;
          for (const record of found) byId.set(record.normalized.externalId, record);
        } catch (error) {
          failed = true;
          console.log(`  ! ${target.slug} — recherche « ${keywords} » impossible : ${error instanceof Error ? error.message : String(error)}`);
        }
      }
      if (failed && byId.size === 0) {
        tally.errors += 1;
        continue;
      }
      const known = new Set(target.knownExternalIds);
      const records = [...byId.values()].filter((record) => !known.has(record.normalized.externalId));
      const lastKnownPrice = target.lastKnownPrice === null ? null : Number(target.lastKnownPrice);
      const priceOf = (record: (typeof records)[number]) => {
        const price = normalizeProviderProductReviewPrice(record.normalized.price ?? { amount: null, currency: null });
        return price?.currency === "EUR" ? Number(price.amount) : null;
      };
      const scored = records
        .map((record) => ({ record, match: withPriceCheck(score(record.normalized.title ?? ""), priceOf(record), lastKnownPrice) }))
        .filter(({ match }) => match.decision !== "discarded")
        .sort((a, b) => b.match.score - a.match.score)
        .slice(0, keep);
      if (scored.length === 0) {
        tally.none += 1;
        console.log(`  · ${target.category} ${target.brand} ${target.model} — aucune annonce retenue (${records.length} résultats nouveaux)`);
        continue;
      }
      console.log(`  ${target.category} ${target.brand} ${target.model}${lastKnownPrice ? ` (dernier prix connu ${lastKnownPrice} €)` : ""}`);
      for (const { record, match } of scored) {
        tally[match.decision as "auto" | "to-validate"] += 1;
        const price = normalizeProviderProductReviewPrice(record.normalized.price ?? { amount: null, currency: null });
        const affiliateUrl = typeof record.rawProduct.promotion_link === "string" ? record.rawProduct.promotion_link : null;
        console.log(
          `     ${match.decision === "auto" ? "✓" : "?"} ${match.score.toFixed(2)} ${price ? `${price.amount} ${price.currency}` : "prix ?"} « ${(record.normalized.title ?? "").slice(0, 90)} »`,
        );
        if (!apply) continue;
        const componentId = target.kind === "component" ? target.id : null;
        const bundleId = target.kind === "bundle" ? target.id : null;
        const [row] = (await sql`
          insert into private.component_offer_matches
            (public_component_id, public_bundle_id, external_product_id, country_code, title, product_url, affiliate_url, image_url,
             price_amount, price_currency, score, score_details, decision)
          values (${componentId}, ${bundleId}, ${record.normalized.externalId}, ${COUNTRY}, ${record.normalized.title ?? ""}, ${record.normalized.productUrl},
                  ${affiliateUrl}, ${record.normalized.imageUrl}, ${price?.amount ?? null}, ${price?.currency ?? null}, ${match.score},
                  ${sql.json(match.details as never)}, ${match.decision})
          on conflict do nothing
          returning id
        `) as Array<{ id: string }>;
        if (row && match.decision === "auto") await matches.attach(row.id);
      }
    }
    console.log(`\nAuto : ${tally.auto} · à valider : ${tally["to-validate"]} · sans annonce : ${tally.none} · erreurs : ${tally.errors}`);
    if (!apply) console.log("Simulation : rien n'est écrit (relancer avec --apply).");
  } finally {
    await sql.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
