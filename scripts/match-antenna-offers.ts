// AliExpress listings for the antennas published from a review batch: search
// through the affiliate API (market FR, EUR), score each listing
// (src/server/offer-matching), keep the best ones. "auto" matches are attached
// at once at the LISTING level (SKU access not granted: shown as the listing's
// price); "to-validate" ones wait for the reviewer in /review/offers.
// LOCAL database only; dry run unless --apply.
//   node --env-file=.env.local --conditions=react-server --import tsx scripts/match-antenna-offers.ts \
//     --batch lot-antennes-mmcx-2026-10 [--apply] [--keep 3]

import postgres from "postgres";
import { createAliExpressClient } from "../src/server/aliexpress/aliexpress-client";
import { loadAliExpressConfig } from "../src/server/aliexpress/aliexpress-config";
import { scoreAntennaListing } from "../src/server/offer-matching/antenna-offer-matching";
import { createPostgresOfferMatches } from "../src/server/offer-matching/postgres-offer-matches";
import { isLocalProductIngestionDatabase, loadProductIngestionDatabaseConfig } from "../src/server/product-ingestion/database-config";
import { normalizeProviderProductReviewPrice } from "../src/server/provider-product-review/provider-product-review-price";
import { parseFrequencyBandGhz } from "../src/features/compatibility/parse-frequency-band";
import { parseSpecQuote } from "../src/server/spec-quote-parsing/spec-quote-parsers";

const RATE_LIMIT_DELAY_MS = 1000;
const COUNTRY = "FR" as const;

function arg(name: string) {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1]! : null;
}

// Search keywords, most precise first: the full name, then brand + family
// words (no connector, polarization, band, length or angle: long queries
// return nothing), then the same + "antenna".
function keywordVariants(brand: string, model: string) {
  const full = `${brand} ${model}`.replace(/°/g, "").replace(/\s+/g, " ").trim();
  const family = model
    .split(/\s+/)
    .filter((word) => !/^(?:mmcx|sma|rp-sma|u\.fl|rhcp|lhcp|linear)$/i.test(word) && !/^\d+(?:\.\d+)?(?:g|ghz|mm|°)?$/i.test(word) && !/^\d+°?$/.test(word))
    .join(" ");
  return [...new Set([full, `${brand} ${family}`.trim(), `${brand} ${family} antenna`.trim()])];
}

function single(field: "connector" | "polarization", text: string) {
  const parsed = parseSpecQuote(field, text);
  return parsed.kind === "value" ? (parsed.value as string) : null;
}

async function main() {
  const batch = arg("batch");
  const apply = process.argv.includes("--apply");
  const keep = Number(arg("keep") ?? "3");
  if (!batch) throw new Error("--batch is required");
  const dbConfig = loadProductIngestionDatabaseConfig(process.env);
  if (!isLocalProductIngestionDatabase(dbConfig)) throw new Error("local database expected");
  const sql = postgres(dbConfig.databaseUrl, { max: 1 });
  const client = createAliExpressClient({ config: loadAliExpressConfig(process.env) });
  const matches = createPostgresOfferMatches(sql);

  try {
    const components = (await sql`
      select c.id, c.brand, c.model, c.specifications
      from private.review_candidate_publications p
      join private.review_candidates k on k.id = p.candidate_id
      join public.components c on c.id = p.public_component_id
      where k.batch = ${batch}
      order by c.brand, c.model
    `) as Array<{ id: string; brand: string; model: string; specifications: Record<string, string> }>;
    console.log(`${components.length} composants publiés depuis ${batch}`);

    const tally = { auto: 0, "to-validate": 0, none: 0, errors: 0 };
    for (const [index, component] of components.entries()) {
      if (index > 0) await new Promise((resolve) => setTimeout(resolve, RATE_LIMIT_DELAY_MS));
      const connector = single("connector", component.specifications.connector_type ?? "");
      const polarization = single("polarization", component.specifications.polarization ?? "");
      if (!connector || !polarization) continue;
      const ghz = parseFrequencyBandGhz(component.specifications.frequency_band ?? "");
      const band = ghz ? { minMhz: Math.round(ghz.minGhz * 1000), maxMhz: Math.round(ghz.maxGhz * 1000) } : null;
      const byId = new Map<string, Awaited<ReturnType<typeof client.searchProductRecordsForMarket>>["result"][number]>();
      let failed = false;
      for (const [attempt, keywords] of keywordVariants(component.brand, component.model).entries()) {
        if (byId.size >= 10) break;
        if (attempt > 0) await new Promise((resolve) => setTimeout(resolve, RATE_LIMIT_DELAY_MS));
        try {
          const found = (await client.searchProductRecordsForMarket({ keywords, page: 1, pageSize: 20, marketContext: { countryCode: COUNTRY } })).result;
          for (const record of found) byId.set(record.normalized.externalId, record);
        } catch (error) {
          failed = true;
          console.log(`  ! ${component.brand} ${component.model} — recherche « ${keywords} » impossible : ${error instanceof Error ? error.message : String(error)}`);
        }
      }
      if (failed && byId.size === 0) {
        tally.errors += 1;
        continue;
      }
      const records = [...byId.values()];
      const scored = records
        .map((record) => ({ record, match: scoreAntennaListing({ brand: component.brand, model: component.model, connector, polarization, band }, record.normalized.title ?? "") }))
        .filter(({ match }) => match.decision !== "discarded")
        .sort((a, b) => b.match.score - a.match.score)
        .slice(0, keep);
      if (scored.length === 0) {
        tally.none += 1;
        console.log(`  · ${component.brand} ${component.model} — aucune annonce retenue (${records.length} résultats)`);
        continue;
      }
      console.log(`  ${component.brand} ${component.model}`);
      for (const { record, match } of scored) {
        tally[match.decision as "auto" | "to-validate"] += 1;
        const price = normalizeProviderProductReviewPrice(record.normalized.price ?? { amount: null, currency: null });
        const affiliateUrl = typeof record.rawProduct.promotion_link === "string" ? record.rawProduct.promotion_link : null;
        console.log(
          `     ${match.decision === "auto" ? "✓" : "?"} ${match.score.toFixed(2)} ${price ? `${price.amount} ${price.currency}` : "prix ?"} « ${(record.normalized.title ?? "").slice(0, 90)} »`,
        );
        if (!apply) continue;
        const [row] = (await sql`
          insert into private.component_offer_matches
            (public_component_id, external_product_id, country_code, title, product_url, affiliate_url, image_url,
             price_amount, price_currency, score, score_details, decision)
          values (${component.id}, ${record.normalized.externalId}, ${COUNTRY}, ${record.normalized.title ?? ""}, ${record.normalized.productUrl},
                  ${affiliateUrl}, ${record.normalized.imageUrl}, ${price?.amount ?? null}, ${price?.currency ?? null}, ${match.score},
                  ${sql.json(match.details as never)}, ${match.decision})
          on conflict (public_component_id, external_product_id, country_code) do nothing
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
