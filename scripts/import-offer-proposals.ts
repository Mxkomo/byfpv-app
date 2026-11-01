// Imports the proposals file of the weekly GitHub Action
// (.github/workflows/weekly-offer-proposals.yml, artifact
// "offer-proposals") into the LOCAL database, where they wait for the
// reviewer in /review/offers. Never attaches anything: every proposal is
// written "to-validate", even an exact name match (the scorer's verdict is
// kept in score_details.scorerDecision). A listing already matched to the
// item (pending, accepted or rejected) or already attached is skipped, so a
// rejected listing never comes back. Items unknown locally are reported.
// Then, after validation, the usual export: scripts/export-catalog-cloud-sql.ts.
// Dry run unless --apply.
//
//   node --env-file=.env.local --import tsx scripts/import-offer-proposals.ts --file offer-proposals.json [--apply]

import { readFile } from "node:fs/promises";
import postgres from "postgres";
import {
  countProposals,
  OFFER_PROPOSAL_COUNTRY,
  OfferProposalsFileSchema,
  proposalMatchRows,
} from "../src/server/offer-matching/catalog-offer-proposals";
import { isLocalProductIngestionDatabase, loadProductIngestionDatabaseConfig } from "../src/server/product-ingestion/database-config";

function arg(name: string) {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1]! : null;
}

async function main() {
  const filePath = arg("file");
  if (!filePath) throw new Error("--file <offer-proposals.json> requis");
  const apply = process.argv.includes("--apply");
  const file = OfferProposalsFileSchema.parse(JSON.parse(await readFile(filePath, "utf8")));
  const counts = countProposals(file);
  console.log(
    `Fichier du ${file.generatedAt} : ${counts.itemsWithoutOffer} fiches sans offre proposable, ${counts.proposals} propositions (${counts.itemsWithProposals} fiches)`,
  );

  const config = loadProductIngestionDatabaseConfig(process.env);
  if (!isLocalProductIngestionDatabase(config)) throw new Error("local database expected");
  const sql = postgres(config.databaseUrl, { max: 1 });
  try {
    const rows = proposalMatchRows(file);
    const slugs = [...new Set(rows.map((row) => row.slug))];
    const local = (await sql`
      select 'component' as kind, c.id, c.slug,
             coalesce(array_agg(distinct m.external_product_id) filter (where m.id is not null), '{}')
               || coalesce(array_agg(distinct o.external_product_id) filter (where o.id is not null), '{}') as known
      from public.components c
      left join private.component_offer_matches m on m.public_component_id = c.id and m.country_code = ${OFFER_PROPOSAL_COUNTRY}
      left join public.component_market_offers o on o.public_component_id = c.id and o.country_code = ${OFFER_PROPOSAL_COUNTRY}
      where c.slug = any(${slugs}) and c.catalog_status = 'active'
      group by c.id
      union all
      select 'bundle', b.id, b.slug,
             coalesce(array_agg(distinct m.external_product_id) filter (where m.id is not null), '{}')
               || coalesce(array_agg(distinct o.external_product_id) filter (where o.id is not null), '{}')
      from public.component_bundles b
      left join private.component_offer_matches m on m.public_bundle_id = b.id and m.country_code = ${OFFER_PROPOSAL_COUNTRY}
      left join public.component_bundle_market_offers o on o.public_bundle_id = b.id and o.country_code = ${OFFER_PROPOSAL_COUNTRY}
      where b.slug = any(${slugs}) and b.catalog_status = 'active'
      group by b.id
    `) as Array<{ kind: "component" | "bundle"; id: string; slug: string; known: string[] }>;
    const byKey = new Map(local.map((item) => [`${item.kind}:${item.slug}`, item]));

    const tally = { imported: 0, known: 0, missing: 0 };
    const missing = new Set<string>();
    for (const row of rows) {
      const target = byKey.get(`${row.kind}:${row.slug}`);
      if (!target) {
        tally.missing += 1;
        missing.add(row.slug);
        continue;
      }
      if (target.known.includes(row.externalProductId)) {
        tally.known += 1;
        continue;
      }
      console.log(`  ? ${row.score.toFixed(2)} [${String(row.scoreDetails.via)}] ${row.name} ← ${row.externalProductId} ${row.priceAmount ?? "?"} ${row.priceCurrency ?? ""} « ${row.title.slice(0, 80)} »`);
      tally.imported += 1;
      if (!apply) continue;
      const componentId = row.kind === "component" ? target.id : null;
      const bundleId = row.kind === "bundle" ? target.id : null;
      await sql`
        insert into private.component_offer_matches
          (public_component_id, public_bundle_id, external_product_id, country_code, title, product_url, affiliate_url, image_url,
           price_amount, price_currency, score, score_details, decision)
        values (${componentId}, ${bundleId}, ${row.externalProductId}, ${OFFER_PROPOSAL_COUNTRY}, ${row.title}, ${row.productUrl},
                ${row.affiliateUrl}, ${row.imageUrl}, ${row.priceAmount}, ${row.priceCurrency}, ${row.score},
                ${sql.json(row.scoreDetails as never)}, ${row.decision})
        on conflict do nothing
      `;
    }
    if (missing.size > 0) console.log(`Absentes de la base locale (ignorées) : ${[...missing].join(", ")}`);
    console.log(`\nÀ valider : ${tally.imported} · déjà connues : ${tally.known} · fiche absente en local : ${tally.missing}`);
    console.log(apply ? "Importé : valider dans /review/offers, puis scripts/export-catalog-cloud-sql.ts." : "Simulation : rien n'est écrit (relancer avec --apply).");
  } finally {
    await sql.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
