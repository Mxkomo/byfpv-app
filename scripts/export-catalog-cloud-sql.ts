// Prepares (never applies) the SQL that carries to the cloud what was decided
// locally (4. variant offers since 2026-11-05):
//   1. the components published from review lots (private.review_candidate_publications),
//      with their current local name, specifications, provenance and image;
//   2. the ACCEPTED offer matches (validated by the reviewer or automatic),
//      components and FC+ESC stacks.
// Targets are found by SLUG: cloud and local ids differ (stacks). Every
// insert is idempotent (on conflict do nothing): re-applying the file, or
// applying it over a cloud where some rows already exist, changes nothing.
// LOCAL database read only.
//
//   node --env-file=.env.local --import tsx scripts/export-catalog-cloud-sql.ts --out scripts/cloud/catalog-2026-10-08.sql

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import postgres from "postgres";
import { isLocalProductIngestionDatabase, loadProductIngestionDatabaseConfig } from "../src/server/product-ingestion/database-config";
import { createPostgresOfferMatches } from "../src/server/offer-matching/postgres-offer-matches";
import { createPostgresVariantOfferProposals } from "../src/server/offer-matching/postgres-variant-offer-proposals";
import { variantOfferCloudSql } from "../src/server/offer-matching/variant-offer-cloud-sql";
import { parseOfferPackUnitCount } from "../src/server/offer-matching/offer-pack-unit-count";

// Migrations the file relies on, to apply first (with every earlier one).
const REQUIRED_MIGRATIONS = [
  "20261007130000_add_component_specification_provenance.sql",
  "20261026120000_add_component_market_offer_pack_unit_count.sql",
];

function literal(value: unknown) {
  if (value === null || value === undefined) return "null";
  return `'${String(value).replace(/'/g, "''")}'`;
}

function arg(name: string) {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1]! : null;
}

async function main() {
  const out = arg("out");
  if (!out) throw new Error("--out <fichier> requis");
  const config = loadProductIngestionDatabaseConfig(process.env);
  if (!isLocalProductIngestionDatabase(config)) throw new Error("local database expected");
  const sql = postgres(config.databaseUrl, { max: 1 });
  try {
    const components = (await sql`
      select k.slug as category, c.brand, c.model, c.slug, c.image_url, c.specifications, c.specification_provenance, r.batch
      from private.review_candidate_publications p
      join private.review_candidates r on r.id = p.candidate_id
      join public.components c on c.id = p.public_component_id
      join public.component_categories k on k.id = c.category_id
      where c.catalog_status = 'active'
      order by r.batch, c.brand, c.model
    `) as Array<{ category: string; brand: string; model: string; slug: string; image_url: string; specifications: unknown; specification_provenance: unknown; batch: string }>;
    const accepted = await createPostgresOfferMatches(sql).listAccepted();
    // Variant-level offers validated in /review/offers (SKU API).
    const acceptedVariants = await createPostgresVariantOfferProposals(sql).listAccepted();
    // Lot contents (propellers, motors) known locally — read from the title
    // or set in /review/offers — carried to offers that already exist.
    const packCounts = (await sql`
      select c.slug, o.external_product_id, o.country_code, o.pack_unit_count
      from public.component_market_offers o
      join public.components c on c.id = o.public_component_id
      where o.pack_unit_count is not null and c.catalog_status = 'active'
      order by c.slug, o.external_product_id
    `) as Array<{ slug: string; external_product_id: string; country_code: string; pack_unit_count: number }>;
    const packUpdates = packCounts.map(
      (row) => `update public.component_market_offers o set pack_unit_count = ${row.pack_unit_count}
from public.components c
where c.id = o.public_component_id and c.slug = ${literal(row.slug)}
  and o.external_product_id = ${literal(row.external_product_id)} and o.country_code = ${literal(row.country_code)}
  and o.pack_unit_count is distinct from ${row.pack_unit_count};`,
    );

    const componentInserts = components.map(
      (component) => `insert into public.components (category_id, brand, model, slug, description, image_url, specifications, specification_provenance, price_cents, catalog_status, is_fixture)
select k.id, ${literal(component.brand)}, ${literal(component.model)}, ${literal(component.slug)}, null, ${literal(component.image_url)},
       ${literal(JSON.stringify(component.specifications))}::jsonb, ${literal(JSON.stringify(component.specification_provenance ?? {}))}::jsonb, null, 'active', false
from public.component_categories k where k.slug = ${literal(component.category)}
on conflict (slug) do nothing;`,
    );
    const offerInserts = accepted.map((match) => {
      const values = `'aliexpress', ${literal(match.external_product_id)}, 'listing', null, ${literal(match.country_code)}, 'unknown',
       ${literal(match.price_amount)}, ${literal(match.price_currency)}, ${literal(match.product_url)}, ${literal(match.affiliate_url)}, now(), now()`;
      const comment = `-- ${match.component_name} ← « ${match.title.slice(0, 80).replace(/\n/g, " ")} » (${match.decision}, score ${Number(match.score).toFixed(2)})`;
      return match.public_bundle_id
        ? `${comment}
insert into public.component_bundle_market_offers
  (public_bundle_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status,
   price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at)
select b.id, ${values}
from public.component_bundles b where b.slug = ${literal(match.component_slug)} and b.catalog_status = 'active'
on conflict (public_bundle_id, external_product_id, country_code) do nothing;`
        : `${comment}
insert into public.component_market_offers
  (public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status,
   price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, pack_unit_count)
select c.id, ${values}, ${parseOfferPackUnitCount(match.component_category, match.title) ?? "null"}
from public.components c where c.slug = ${literal(match.component_slug)} and c.catalog_status = 'active'
on conflict (public_component_id, external_product_id, country_code) do nothing;`;
    });

    const body = [
      "-- PREPARED, NOT APPLIED. Generated by scripts/export-catalog-cloud-sql.ts",
      `-- on ${new Date().toISOString()} from the local database.`,
      "-- Apply to the cloud by hand, LAST step of the deploy checklist of the day (docs/deploy-checklist-*.md):",
      "-- AFTER the migrations (every pending one, at least:",
      ...REQUIRED_MIGRATIONS.map((name) => `--   supabase/migrations/${name}`),
      "-- ) and AFTER deploying the code: it reads specification_provenance and",
      "-- accepts an antenna without polarization; the code in production",
      "-- before that rejects such a row.",
      "-- Idempotent: every insert is 'on conflict do nothing', every update",
      "-- only changes a row that still differs.",
      "",
      "begin;",
      "",
      `-- 1. ${components.length} composants publiés depuis les lots de revue`,
      ...componentInserts,
      "",
      `-- 2. ${accepted.length} offres AliExpress validées (niveau annonce, « prix de l'annonce »)`,
      ...offerInserts,
      "",
      `-- 3. ${packUpdates.length} contenus de lot (hélices, moteurs) connus en local`,
      ...packUpdates,
      "",
      `-- 4. ${acceptedVariants.length} offres de variante validées (API SKU) : l'offre de la fiche sur l'annonce`,
      "--    est créée ou passée au niveau de la variante. REQUIERT le code du rafraîchissement qui connaît",
      "--    les offres de variante (scripts/refresh-market-offers.ts, commit a429765) déjà déployé.",
      ...acceptedVariants.map((proposal) => `${variantOfferCloudSql(proposal)}\n`),
      "",
      "commit;",
      "",
    ].join("\n");
    await mkdir(path.dirname(out), { recursive: true });
    await writeFile(out, body);
    console.log(`${components.length} composants, ${accepted.length} offres, ${acceptedVariants.length} offres de variante → ${out} (préparé, non appliqué)`);
  } finally {
    await sql.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
