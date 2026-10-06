// Re-downloads ONE stored source of a review fiche with the current fetcher
// (charset-aware decoding, text extraction) and replaces its stored text —
// for a page stored corrupted (studiosport.fr, Latin-1 decoded as UTF-8,
// 2026-10-06). LOCAL database only; dry run unless --apply. Refused when a
// decision quotes this source: its quote must keep matching the text it was
// verified against.
//   node --env-file=.env.local --conditions=react-server --import tsx experiments/densification-extraction/refetch-source.ts \
//     --batch lot-antennes-mmcx-2026-10 --fiche L020 --source ajout-1 [--apply]

import postgres from "postgres";
import { isLocalProductIngestionDatabase, loadProductIngestionDatabaseConfig } from "../../src/server/product-ingestion/database-config";
import { createSourcePageFetcher } from "../../src/server/source-pages/fetch-source-page";

function arg(name: string) {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1]! : null;
}

async function main() {
  const batch = arg("batch");
  const fiche = arg("fiche");
  const sourceKey = arg("source");
  const apply = process.argv.includes("--apply");
  if (!batch || !fiche || !sourceKey) throw new Error("--batch, --fiche and --source are required");
  const config = loadProductIngestionDatabaseConfig(process.env);
  if (!isLocalProductIngestionDatabase(config)) throw new Error("local database expected");
  const sql = postgres(config.databaseUrl, { max: 1 });
  try {
    const [document] = (await sql`
      select d.id, d.url, d.text_sha256, length(d.text)::int as length
      from private.review_candidate_documents d join private.review_candidates c on c.id = d.candidate_id
      where c.batch = ${batch} and c.identity->'sourceIds'->>0 = ${fiche} and d.source_key = ${sourceKey}
    `) as Array<{ id: string; url: string; text_sha256: string; length: number }>;
    if (!document) throw new Error(`${fiche} · ${sourceKey} introuvable dans ${batch}`);
    const [{ quoted }] = (await sql`
      select count(*)::int as quoted from private.review_candidate_fields where human_quote_document_id = ${document.id}
    `) as Array<{ quoted: number }>;
    if (quoted > 0) throw new Error(`${quoted} décision(s) citent cette source : texte laissé tel quel`);

    const page = await createSourcePageFetcher()(document.url);
    console.log(`${document.url}\n  avant : ${document.length} car. (${document.text_sha256.slice(0, 12)})\n  après : ${page.text.length} car. (${page.textSha256.slice(0, 12)})`);
    for (const line of page.text.split("\n").filter((candidate) => /ghz|mhz|bande|band|polari/i.test(candidate))) {
      console.log(`  « ${line.slice(0, 140)} »`);
    }
    if (!apply) {
      console.log("Simulation seulement : relancer avec --apply.");
      return;
    }
    await sql`
      update private.review_candidate_documents
      set text = ${page.text}, text_sha256 = ${page.textSha256}, http_status = ${page.httpStatus}, fetched_at = ${page.fetchedAt},
          variant_titles = ${page.variantTitles ? sql.json([...page.variantTitles] as never) : null}
      where id = ${document.id}
    `;
    console.log("Texte remplacé.");
  } finally {
    await sql.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
