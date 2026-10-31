#!/usr/bin/env node
// Regenerates the catalog snapshot section of supabase/seed.sql (between the
// SNAPSHOT_BEGIN / SNAPSHOT_END markers): the public catalog of a Supabase
// project (active components and fc-esc-stack bundles, their items, slug
// aliases and market offers), so that `supabase db reset` gives a local site
// with a realistic catalog instead of an empty one. It lives inside seed.sql
// because that is the only seed file the CLI loads by default
// (supabase/config.toml is gitignored, so [db.seed] cannot be shared).
//
// Read-only: it uses the project's PUBLISHABLE key through the public REST
// API, so it only sees what RLS already exposes to any visitor.
//
//   SNAPSHOT_SUPABASE_URL=https://<ref>.supabase.co \
//   SNAPSHOT_SUPABASE_PUBLISHABLE_KEY=sb_publishable_... \
//   node scripts/export-catalog-snapshot.mjs
import { readFileSync, writeFileSync } from "node:fs";

const url = process.env.SNAPSHOT_SUPABASE_URL;
const key = process.env.SNAPSHOT_SUPABASE_PUBLISHABLE_KEY;
const seedFile = new URL("../supabase/seed.sql", import.meta.url);
const SNAPSHOT_BEGIN = "-- >>> SNAPSHOT DU CATALOGUE PUBLIC (généré, ne pas éditer)";
const SNAPSHOT_END = "-- <<< SNAPSHOT DU CATALOGUE PUBLIC";

if (!url || !key) {
  console.error(
    "SNAPSHOT_SUPABASE_URL et SNAPSHOT_SUPABASE_PUBLISHABLE_KEY sont requis.",
  );
  process.exit(1);
}

const PAGE_SIZE = 1000;

/** Reads a whole table through PostgREST, page by page (max_rows cap). */
async function readAll(table, query) {
  const rows = [];
  for (;;) {
    const response = await fetch(`${url}/rest/v1/${table}?${query}`, {
      headers: {
        apikey: key,
        Range: `${rows.length}-${rows.length + PAGE_SIZE - 1}`,
      },
    });
    if (!response.ok) {
      throw new Error(`${table}: HTTP ${response.status} ${await response.text()}`);
    }
    const page = await response.json();
    rows.push(...page);
    if (page.length < PAGE_SIZE) return rows;
  }
}

function literal(value) {
  if (value === null || value === undefined) return "null";
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (typeof value === "object") {
    return `'${JSON.stringify(value).replaceAll("'", "''")}'::jsonb`;
  }
  return `'${String(value).replaceAll("'", "''")}'`;
}

/** One idempotent insert per row; `overrides` replaces a column's SQL. */
function inserts(table, rows, conflict, overrides = {}) {
  return rows
    .map((row) => {
      const columns = Object.keys(row);
      const values = columns.map((column) =>
        column in overrides ? overrides[column](row) : literal(row[column]),
      );
      return `insert into ${table} (${columns.join(", ")})\nvalues (${values.join(", ")})\non conflict ${conflict} do nothing;`;
    })
    .join("\n");
}

const categories = await readAll("component_categories", "select=id,slug");
const categorySlugById = new Map(categories.map((category) => [category.id, category.slug]));

// Product families (migration 20261031120000): absent from a project that
// does not have the migration yet — the snapshot then carries none.
const families = await readAll("component_families", "select=*&order=id").catch((error) => {
  if (/component_families: HTTP 404/.test(error.message)) return [];
  throw error;
});

const components = await readAll(
  "components",
  "select=*&catalog_status=eq.active&is_fixture=eq.false&order=id",
);
const componentIds = new Set(components.map((component) => component.id));

const bundles = await readAll(
  "component_bundles",
  "select=*&catalog_status=eq.active&is_fixture=eq.false&order=id",
);
const bundleIds = new Set(bundles.map((bundle) => bundle.id));

const items = (await readAll("component_bundle_items", "select=*&order=bundle_id,role"))
  .filter((item) => bundleIds.has(item.bundle_id));
const aliases = (await readAll("component_slug_aliases", "select=*&order=id"))
  .filter((alias) => componentIds.has(alias.component_id));
const offers = (await readAll("component_market_offers", "select=*&order=id"))
  .filter((offer) => componentIds.has(offer.public_component_id));
const bundleOffers = (await readAll("component_bundle_market_offers", "select=*&order=id"))
  .filter((offer) => bundleIds.has(offer.public_bundle_id));

for (const offer of [...offers, ...bundleOffers]) {
  if (offer.provider_variant_id !== null) {
    // Variant offers reference private.provider_product_variants, which the
    // public API cannot read: the snapshot would violate the foreign key.
    throw new Error(`offre ${offer.id} : portée variante non exportable.`);
  }
}

const snapshot = `${SNAPSHOT_BEGIN}
-- Généré par scripts/export-catalog-snapshot.mjs le ${new Date().toISOString().slice(0, 10)}
-- depuis ${new URL(url).host} (clé publique, lecture seule) :
-- ${components.length} composants, ${bundles.length} stacks, ${offers.length + bundleOffers.length} offres.
-- Relancer le script pour le rafraîchir.

begin;

${inserts("public.component_families", families, "(id)", {
  category_id: (row) => {
    const slug = categorySlugById.get(row.category_id);
    if (!slug) throw new Error(`famille ${row.slug} : catégorie inconnue.`);
    return `(select id from public.component_categories where slug = ${literal(slug)})`;
  },
})}

${inserts("public.components", components, "(id)", {
  category_id: (row) => {
    const slug = categorySlugById.get(row.category_id);
    if (!slug) throw new Error(`composant ${row.slug} : catégorie inconnue.`);
    return `(select id from public.component_categories where slug = ${literal(slug)})`;
  },
})}

${inserts("public.component_bundles", bundles, "(id)")}

${inserts("public.component_bundle_items", items, "(bundle_id, role)")}

${inserts("public.component_slug_aliases", aliases, "(id)")}

${inserts("public.component_market_offers", offers, "(id)")}

${inserts("public.component_bundle_market_offers", bundleOffers, "(id)")}

commit;
${SNAPSHOT_END}
`;

const seed = readFileSync(seedFile, "utf8");
const begin = seed.indexOf(SNAPSHOT_BEGIN);
const end = seed.indexOf(SNAPSHOT_END);
const updatedSeed =
  begin === -1
    ? `${seed.trimEnd()}\n\n${snapshot}`
    : `${seed.slice(0, begin)}${snapshot}${seed.slice(end + SNAPSHOT_END.length + 1)}`;
writeFileSync(seedFile, updatedSeed);
console.log(
  `supabase/seed.sql (snapshot) : ${families.length} familles, ${components.length} composants, ${bundles.length} stacks, ${items.length} éléments de stack, ${aliases.length} alias, ${offers.length} offres composant, ${bundleOffers.length} offres stack.`,
);
