// One-off (2026-10-08): apply the name finishing (catalog-naming.ts) to the
// antennas already published from review lots, before they reach the cloud.
// Brand, model and slug are rewritten in public.components and the slug in
// private.review_candidate_publications. The slug follows the name: these
// components exist only in the local database, no public URL changes.
// LOCAL database only; dry run unless --apply.
//
//   node --env-file=.env.local --import tsx scripts/finish-published-names.ts [--apply]

import postgres from "postgres";
import { isLocalProductIngestionDatabase, loadProductIngestionDatabaseConfig } from "../src/server/product-ingestion/database-config";
import { finishBrand, finishModel } from "../src/server/review-candidate-publication/catalog-naming";
import { slugify } from "../src/server/review-candidate-publication/review-candidate-publication";

async function main() {
  const apply = process.argv.includes("--apply");
  const config = loadProductIngestionDatabaseConfig(process.env);
  if (!isLocalProductIngestionDatabase(config)) throw new Error("local database expected");
  const sql = postgres(config.databaseUrl, { max: 1 });
  try {
    // Existing catalog first: on a tie, its casing wins.
    const antennas = (await sql`
      select c.id, c.brand, c.model, c.slug, p.candidate_id is not null as published
      from public.components c
      join public.component_categories k on k.id = c.category_id
      left join private.review_candidate_publications p on p.public_component_id = c.id
      where k.slug = 'video-antenna' and c.catalog_status = 'active' and c.brand <> 'ByFPV Demo'
      order by (p.candidate_id is not null), c.brand, c.model
    `) as Array<{ id: string; brand: string; model: string; slug: string; published: boolean }>;
    const taken = new Set(((await sql`select slug from public.components`) as Array<{ slug: string }>).map((row) => row.slug));

    const changes: Array<{ id: string; from: string; brand: string; model: string; slug: string; slugFrom: string }> = [];
    for (const antenna of antennas.filter((row) => row.published)) {
      const brand = finishBrand(antenna.brand);
      const siblings = antennas.filter((row) => finishBrand(row.brand).toLowerCase() === brand.toLowerCase()).map((row) => row.model);
      const model = finishModel(antenna.model, siblings);
      if (brand === antenna.brand && model === antenna.model) continue;
      const slug = slugify(`${brand} ${model}`);
      if (slug !== antenna.slug && taken.has(slug)) throw new Error(`slug ${slug} déjà pris (${antenna.brand} ${antenna.model})`);
      taken.add(slug);
      changes.push({ id: antenna.id, from: `${antenna.brand} ${antenna.model}`, brand, model, slug, slugFrom: antenna.slug });
    }
    for (const change of changes) console.log(`  ${change.from}  →  ${change.brand} ${change.model}${change.slug !== change.slugFrom ? `  [${change.slug}]` : ""}`);
    console.log(`${changes.length} nom(s) à finir sur ${antennas.filter((row) => row.published).length} antennes publiées.`);
    if (!apply) {
      console.log("Simulation : rien n'est écrit (relancer avec --apply).");
      return;
    }
    await sql.begin(async (transaction) => {
      for (const change of changes) {
        await transaction`update public.components set brand = ${change.brand}, model = ${change.model}, slug = ${change.slug}, updated_at = now() where id = ${change.id}`;
        await transaction`update private.review_candidate_publications set slug = ${change.slug} where public_component_id = ${change.id}`;
      }
    });
    console.log("Appliqué en local.");
  } finally {
    await sql.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
