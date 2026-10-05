// Lists the stored source texts of a review batch that are abnormally short,
// and why (READ-ONLY; reads the local database and the fetch cache, never the
// network).
//   node --env-file=.env.local --conditions=react-server --import tsx experiments/densification-extraction/short-sources.ts --batch pilote-moteurs-2026-10
//
// "Image-only description": a Shopify body_html whose text is (almost) empty
// but which holds an <img> — the specs are printed in a picture
// (docs/source-pages-short-text-2026-10-05.md).

import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import postgres from "postgres";
import { isLocalProductIngestionDatabase, loadProductIngestionDatabaseConfig } from "../../src/server/product-ingestion/database-config";
import { htmlToText } from "../../src/server/source-pages/html-text";
import { shopifyJsonUrl, type ShopifyProductJson } from "../../src/server/source-pages/shopify-product-text";

const DIR = import.meta.dirname;
// Below this, a source text is short whatever the reason.
const SHORT_CHARS = 300;
const IMAGE_ONLY_MAX_TEXT = 40;

type CachedResponse = { url: string; status: number; body: string };

async function main() {
  const index = process.argv.indexOf("--batch");
  const batch = index >= 0 ? process.argv[index + 1] : null;
  if (!batch) throw new Error("--batch is required");

  const cache = new Map<string, CachedResponse>();
  for (const file of await readdir(path.join(DIR, ".cache"))) {
    if (!file.endsWith(".json") || file === "blocked-hosts.json") continue;
    const cached = JSON.parse(await readFile(path.join(DIR, ".cache", file), "utf8")) as CachedResponse;
    cache.set(cached.url, cached);
  }

  const config = loadProductIngestionDatabaseConfig(process.env);
  if (!isLocalProductIngestionDatabase(config)) throw new Error("local database expected");
  const sql = postgres(config.databaseUrl, { max: 1 });
  try {
    await sql`set default_transaction_read_only = on`;
    const documents = (await sql`
      select c.target_label, d.source_key, d.url, length(d.text)::int as length
      from private.review_candidate_documents d join private.review_candidates c on c.id = d.candidate_id
      where c.batch = ${batch} order by length(d.text)
    `) as Array<{ target_label: string; source_key: string; url: string; length: number }>;
    const lengths = documents.map((document) => document.length);
    console.log(`Lot ${batch} : ${documents.length} sources, médiane ${lengths[Math.floor(lengths.length / 2)] ?? "—"} caractères`);

    for (const document of documents) {
      const json = cache.get(shopifyJsonUrl(document.url));
      let reason = "";
      if (json?.status === 200) {
        const body = (JSON.parse(json.body) as ShopifyProductJson).product.body_html ?? "";
        const images = (body.match(/<img\b/gi) ?? []).length;
        const text = htmlToText(body).length;
        reason =
          text <= IMAGE_ONLY_MAX_TEXT && images > 0
            ? `description en image seulement (${images} <img>, ${text} car. de texte)`
            : `description : ${text} car. de texte, ${images} <img>`;
      } else if (!cache.has(document.url)) {
        reason = "page absente du cache";
      }
      const flag = document.length < SHORT_CHARS ? "⚠" : " ";
      console.log(`${flag} ${String(document.length).padStart(5)}  ${document.source_key.padEnd(8)} ${document.target_label.padEnd(40)} ${reason}`);
    }
  } finally {
    await sql.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
