// AliExpress listings for catalog items (components and FC+ESC stacks) that
// have no proposable offer: search through the affiliate API (market FR,
// EUR, 50 results per search), then the same keywords on the Advanced API
// hot products (a secondary source, marked via: "hot" in score_details,
// never attached automatically);
// score each listing (src/server/offer-matching), keep the best ones.
// "auto" matches (the listing names exactly the item) are attached at once at
// the LISTING level; "to-validate" ones wait for the reviewer in
// /review/offers. Nothing uncertain is ever attached without the reviewer.
// LOCAL database only (the cloud is read, never written: carry the accepted
// matches with scripts/export-catalog-cloud-sql.ts). Dry run unless --apply.
//
// --from-cloud --out <file.json>: no database at all (the weekly GitHub
// Action, .github/workflows/weekly-offer-proposals.yml). Targets and their
// known listings are read from the cloud public API (publishable key), the
// proposals are written to the file with a readable summary
// (<file>.md, and $GITHUB_STEP_SUMMARY when set). Nothing is written to the
// cloud nor attached; import the file locally with
// scripts/import-offer-proposals.ts, then validate in /review/offers.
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
//   node --conditions=react-server --import tsx scripts/match-catalog-offers.ts \
//     --from-cloud --out offer-proposals.json [--keep 3] [--limit N]

import { appendFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import postgres from "postgres";
import { withAliExpressCallLimitRetry } from "../src/server/aliexpress/aliexpress-retry";
import { createAliExpressClient } from "../src/server/aliexpress/aliexpress-client";
import { loadAliExpressConfig } from "../src/server/aliexpress/aliexpress-config";
import {
  createCloudGet,
  findOfferProposals,
  OFFER_PROPOSAL_COUNTRY,
  readCloudTargetsWithoutOffers,
  summarizeProposals,
  toProposalsFileItem,
  type OfferProposalSearch,
  type OfferProposalTarget,
  type OfferProposalsFile,
} from "../src/server/offer-matching/catalog-offer-proposals";
import { createPostgresOfferMatches } from "../src/server/offer-matching/postgres-offer-matches";
import { isLocalProductIngestionDatabase, loadProductIngestionDatabaseConfig } from "../src/server/product-ingestion/database-config";

const RATE_LIMIT_DELAY_MS = 1000;
const PAGE_SIZE = 50;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function arg(name: string) {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1]! : null;
}

function cloudGet() {
  const url = process.env.CLOUD_SUPABASE_URL;
  const key = process.env.CLOUD_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("CLOUD_SUPABASE_URL et CLOUD_SUPABASE_PUBLISHABLE_KEY sont requis.");
  return createCloudGet(url, key);
}

function aliExpressSearch(): OfferProposalSearch {
  const client = createAliExpressClient({ config: loadAliExpressConfig(process.env) });
  // ApiCallLimit: pause and retry (never an empty result).
  return async (keywords, operation) =>
    (
      await withAliExpressCallLimitRetry(
        () => client.searchProductRecordsForMarket({ keywords, page: 1, pageSize: PAGE_SIZE, marketContext: { countryCode: OFFER_PROPOSAL_COUNTRY } }, operation),
        { onPause: (ms) => console.log(`  … ApiCallLimit : pause de ${ms / 1000} s`) },
      )
    ).result;
}

/** Weekly mode: cloud read → proposals file. No database, no cloud write. */
async function proposeFromCloud(out: string, keep: number) {
  const { activeItemCount, targets: allTargets } = await readCloudTargetsWithoutOffers(cloudGet(), new Date());
  const limit = Number(arg("limit") ?? "0");
  const targets = limit > 0 ? allTargets.slice(0, limit) : allTargets;
  console.log(`${activeItemCount} fiches actives dans le cloud, ${allTargets.length} sans offre proposable${limit > 0 ? ` (limitées à ${targets.length})` : ""}`);
  const search = aliExpressSearch();
  const file: OfferProposalsFile = { version: 1, generatedAt: new Date().toISOString(), country: OFFER_PROPOSAL_COUNTRY, activeItemCount, withoutOfferCount: allTargets.length, items: [] };
  for (const [index, target] of targets.entries()) {
    if (index > 0) await sleep(RATE_LIMIT_DELAY_MS);
    const result = await findOfferProposals(target, search, { keep, delayMs: RATE_LIMIT_DELAY_MS });
    for (const error of result.errors) console.log(`  ! ${target.slug} — ${error}`);
    file.items.push(toProposalsFileItem(target, result));
    console.log(`  ${target.category} ${target.slug} : ${result.failed ? "erreur" : `${result.proposals.length} proposition(s)`}`);
  }
  const summary = summarizeProposals(file);
  await mkdir(path.dirname(path.resolve(out)), { recursive: true });
  await writeFile(out, JSON.stringify(file, null, 2) + "\n");
  await writeFile(out.replace(/\.json$/, "") + ".md", summary);
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, summary);
  console.log(`\n${summary}`);
  // Every search failed: the API is down or the keys are wrong — fail the
  // run so the Action notifies, rather than publish an empty artifact.
  if (targets.length > 0 && file.items.every((item) => item.status === "error")) {
    throw new Error("Toutes les recherches AliExpress ont échoué.");
  }
}

async function main() {
  const apply = process.argv.includes("--apply");
  const keep = Number(arg("keep") ?? "3");
  if (process.argv.includes("--from-cloud")) {
    const out = arg("out");
    if (!out) throw new Error("--from-cloud requiert --out <fichier.json>");
    return proposeFromCloud(out, keep);
  }
  const slugs = process.argv.includes("--without-cloud-offers")
    ? (await readCloudTargetsWithoutOffers(cloudGet(), new Date())).targets.map((target) => target.slug)
    : (arg("slugs") ?? "").split(",").map((slug) => slug.trim()).filter(Boolean);
  if (slugs.length === 0) throw new Error("--slugs ou --without-cloud-offers requis (aucune cible)");
  const dbConfig = loadProductIngestionDatabaseConfig(process.env);
  if (!isLocalProductIngestionDatabase(dbConfig)) throw new Error("local database expected");
  const sql = postgres(dbConfig.databaseUrl, { max: 1 });
  const search = aliExpressSearch();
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
    `) as OfferProposalTarget[];
    const unknown = slugs.filter((slug) => !targets.some((target) => target.slug === slug));
    console.log(`${targets.length} cibles${unknown.length ? ` (absentes de la base locale : ${unknown.join(", ")})` : ""}`);

    const tally = { auto: 0, "to-validate": 0, none: 0, errors: 0 };
    for (const [index, target] of targets.entries()) {
      if (index > 0) await sleep(RATE_LIMIT_DELAY_MS);
      const result = await findOfferProposals(target, search, { keep, delayMs: RATE_LIMIT_DELAY_MS });
      for (const error of result.errors) console.log(`  ! ${target.slug} — ${error}`);
      if (result.failed) {
        tally.errors += 1;
        continue;
      }
      if (result.proposals.length === 0) {
        tally.none += 1;
        console.log(`  · ${target.category} ${target.brand} ${target.model} — aucune annonce retenue (${result.newResultCount} résultats nouveaux)`);
        continue;
      }
      console.log(`  ${target.category} ${target.brand} ${target.model}${target.lastKnownPrice ? ` (dernier prix connu ${Number(target.lastKnownPrice)} €)` : ""}`);
      for (const proposal of result.proposals) {
        tally[proposal.decision] += 1;
        console.log(
          `     ${proposal.decision === "auto" ? "✓" : "?"} ${proposal.score.toFixed(2)} [${proposal.via}] ${proposal.externalProductId} ${proposal.priceAmount ? `${proposal.priceAmount} ${proposal.priceCurrency}` : "prix ?"} « ${proposal.title.slice(0, 90)} »`,
        );
        if (!apply) continue;
        const componentId = target.kind === "component" ? target.id : null;
        const bundleId = target.kind === "bundle" ? target.id : null;
        const [row] = (await sql`
          insert into private.component_offer_matches
            (public_component_id, public_bundle_id, external_product_id, country_code, title, product_url, affiliate_url, image_url,
             price_amount, price_currency, score, score_details, decision)
          values (${componentId}, ${bundleId}, ${proposal.externalProductId}, ${OFFER_PROPOSAL_COUNTRY}, ${proposal.title}, ${proposal.productUrl},
                  ${proposal.affiliateUrl}, ${proposal.imageUrl}, ${proposal.priceAmount}, ${proposal.priceCurrency}, ${proposal.score},
                  ${sql.json(proposal.scoreDetails as never)}, ${proposal.decision})
          on conflict do nothing
          returning id
        `) as Array<{ id: string }>;
        if (row && proposal.decision === "auto") await matches.attach(row.id);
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
