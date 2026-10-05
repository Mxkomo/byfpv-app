// READ-ONLY scan for the frame-weight tolerance bug ("172.4g ± 10g" read as
// 10 g, fixed in product-spec-extractor.ts). Runs the pre-fix regex and the
// fixed extractor on the text of every provider product of the LOCAL
// database, then cross-checks the published frame fiches. Writes nothing to
// any database.
//   node --import tsx experiments/densification-extraction/weight-bug-scan.ts [cloud-frames.json]
// cloud-frames.json (optional): {slug: weight|null} read from the public
// Builder page of the deployed site.

import { readFile } from "node:fs/promises";
import postgres from "postgres";
import {
  collectProductSpecTextFields,
  extractProductSpecs,
  normalizeProductSpecText,
} from "../../src/server/product-spec-extraction/product-spec-extractor";

// Verbatim copy of the pre-fix frame weight logic (commit e66ca9d).
function legacyFrameWeight(text: string): number | undefined {
  const matches = Array.from(
    text.matchAll(
      /(?:frame\s+weight|weight|poids)(?:\s+\S+){0,2}\s+(\d{1,3}(?:\.\d)?)\s*(?:g|grams?|grammes?)\b|\b(\d{1,3}(?:\.\d)?)\s*(?:g|grams?|grammes?)(?:\s+\S+){0,2}\s+(?:frame\s+weight|weight|poids)\b/g,
    ),
  );
  const values = [...new Set(matches.map((match) => Number(match[1] ?? match[2])).filter((value) => value > 0))];
  return values.length === 1 ? values[0] : undefined;
}

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl?.includes("127.0.0.1")) throw new Error("local DATABASE_URL expected");

  const sql = postgres(databaseUrl, { max: 1 });

  try {
    await sql`set default_transaction_read_only = on`;

    const products = await sql<
      Array<{ id: string; title: string | null; raw_payload: Record<string, unknown> | null; category: string | null }>
    >`
      select p.id, p.title, s.raw_payload,
             coalesce(p.reviewed_category, p.classification_category) as category
      from private.provider_products p
      left join private.provider_product_snapshots s on s.id = p.last_snapshot_id
    `;
    const affected = [];

    for (const product of products) {
      const input = { title: product.title, rawPayload: product.raw_payload ?? {} };
      const text = normalizeProductSpecText(collectProductSpecTextFields(input).join(" "));
      const legacy = legacyFrameWeight(text);
      const fixed = extractProductSpecs({ category: "frame", ...input }).specs.frameWeightGrams?.value;

      if (legacy !== fixed) {
        affected.push({ id: product.id, category: product.category, title: product.title, legacy, fixed });
      }
    }

    console.log(`provider products scanned: ${products.length}; legacy ≠ fixed: ${affected.length}`);
    for (const row of affected) console.log(" ", JSON.stringify(row));

    // Every stored extraction that carries a frame weight, with its source title.
    const stored = await sql<Array<{ id: string; title: string | null; weight: number; version: string }>>`
      select p.id, p.title, (e.specs->'frameWeightGrams'->>'value')::numeric::float8 as weight, e.extractor_version as version
      from private.provider_product_spec_extractions e
      join private.provider_products p on p.id = e.provider_product_id
      where e.specs ? 'frameWeightGrams'
    `;
    console.log(`\nstored extractions with frameWeightGrams: ${stored.length}`);
    for (const row of stored) {
      const fixed = extractProductSpecs({ category: "frame", title: row.title, rawPayload: {} }).specs.frameWeightGrams?.value;
      console.log(`  ${row.weight} g (${row.version}) fixed-parser=${fixed ?? "—"} | ${row.title}`);
    }

    // Published frame fiches, local, with the weight the parser would read from
    // their provider title (old and fixed) when a publication exists.
    const fiches = await sql<Array<{ slug: string; weight: number | null; title: string | null; status: string }>>`
      select c.slug, (c.specifications->>'frame_weight_grams')::float8 as weight, p.title, c.catalog_status as status
      from public.components c
      join public.component_categories cat on cat.id = c.category_id and cat.slug = 'frame'
      left join private.provider_product_publications pub on pub.public_component_id = c.id
      left join private.provider_products p on p.id = pub.provider_product_id
      order by c.slug
    `;
    console.log(`\nlocal frame fiches: ${fiches.length}`);
    const cloud: Record<string, number | null> = process.argv[2]
      ? JSON.parse(await readFile(process.argv[2], "utf8"))
      : {};

    for (const fiche of fiches) {
      const text = fiche.title ? normalizeProductSpecText(fiche.title) : "";
      const legacy = text ? legacyFrameWeight(text) : undefined;
      const fixed = fiche.title
        ? extractProductSpecs({ category: "frame", title: fiche.title, rawPayload: {} }).specs.frameWeightGrams?.value
        : undefined;
      const suspicious = fiche.weight !== null && fiche.weight < 40;
      console.log(
        `  ${fiche.slug} [${fiche.status}] local=${fiche.weight ?? "null"} cloud=${fiche.slug in cloud ? cloud[fiche.slug] : "absent"} ` +
          `title-legacy=${legacy ?? "—"} title-fixed=${fixed ?? "—"}${legacy !== fixed ? " ← BUG PATH" : ""}${suspicious ? " ← poids < 40 g" : ""}`,
      );
    }

    for (const [slug, weight] of Object.entries(cloud)) {
      if (!fiches.some((fiche) => fiche.slug === slug)) {
        console.log(`  cloud-only ${slug} cloud=${weight}${weight !== null && weight < 40 ? " ← poids < 40 g" : ""}`);
      }
    }
  } finally {
    await sql.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
