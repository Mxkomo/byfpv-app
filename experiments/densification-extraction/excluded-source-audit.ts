// Sources from domains excluded by their terms of use
// (src/server/source-pages/source-domain-policy.ts) in the review lots
// already made. LOCAL database only.
//
// 1. Lists the PUBLISHED values whose every source is an excluded domain —
//    to be re-sourced later (the values stay published: technical facts,
//    decision of 2026-11-04).
// 2. With --apply: erases the stored copies of those pages' text —
//    private.review_candidate_documents.text set to '' (URL, domain, date
//    and text_sha256 kept, as the trace of what was read) and the
//    collector's disk cache files of those domains deleted. Domains excluded
//    only because their terms are still unread ("terms-unread") are kept
//    until a human reads them, unless --include-unread. The short quotes
//    in the fields' claims are kept: they are the evidence of the decided
//    values.
//
//   node --env-file=.env.local --conditions=react-server --import tsx \
//     experiments/densification-extraction/excluded-source-audit.ts [--apply [--include-unread]] [--out docs/…md]

import { readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import postgres from "postgres";
import { isLocalProductIngestionDatabase, loadProductIngestionDatabaseConfig } from "../../src/server/product-ingestion/database-config";
import { sourceDomainExclusion } from "../../src/server/source-pages/source-domain-policy";
import { sameValue } from "../../src/server/spec-quote-verification/fields";

const CACHE_DIR = path.join(import.meta.dirname, ".cache");

type Claim = { documentId?: string; value: unknown; verdict: string };
type Row = {
  batch: string;
  target_label: string;
  slug: string;
  field: string;
  decision: string;
  decided_value: unknown;
  consolidated_value: unknown;
  claims: Claim[];
  human_quote_document_id: string | null;
  provenance: Record<string, { provenance?: string; proofUrl?: string }> | null;
};

function arg(name: string) {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

// Review field → catalog specification key (antennas: the only published
// category so far).
const SPEC_KEY: Record<string, string> = {
  frequencyRangeMhz: "frequency_band",
  connector: "connector_type",
  polarization: "polarization",
};

async function main() {
  const apply = process.argv.includes("--apply");
  const includeUnread = process.argv.includes("--include-unread");
  const purgeable = (url: string) => {
    const exclusion = sourceDomainExclusion(url);
    return exclusion !== null && (includeUnread || exclusion.reason !== "terms-unread");
  };
  const out = arg("out");
  const config = loadProductIngestionDatabaseConfig(process.env);
  if (!isLocalProductIngestionDatabase(config)) throw new Error("local database expected");
  const sql = postgres(config.databaseUrl, { max: 1 });

  try {
    const documents = (await sql`select id, domain, url, length(text) as length from private.review_candidate_documents`) as Array<{
      id: string;
      domain: string;
      url: string;
      length: number;
    }>;
    const excludedDocument = new Map(documents.filter((doc) => sourceDomainExclusion(doc.url)).map((doc) => [doc.id, doc]));
    const domainOf = new Map(documents.map((doc) => [doc.id, doc.domain]));

    const rows = (await sql`
      select c.batch, c.target_label, p.slug, f.field, f.decision, f.decided_value, f.consolidated_value, f.claims,
             f.human_quote_document_id, p.specification_provenance as provenance
      from private.review_candidate_publications p
      join private.review_candidates c on c.id = p.candidate_id
      join private.review_candidate_fields f on f.candidate_id = c.id
      where f.decision in ('accepted', 'corrected')
      order by p.slug, f.position
    `) as Row[];

    const onlyExcluded: string[] = [];
    for (const row of rows) {
      const value = row.decided_value ?? row.consolidated_value;
      const sources = new Set<string>();
      for (const claim of row.claims) {
        if (claim.documentId && sameValue(claim.value, value)) sources.add(claim.documentId);
      }
      if (row.human_quote_document_id) sources.add(row.human_quote_document_id);
      const erratum = row.provenance?.[SPEC_KEY[row.field] ?? row.field];
      const otherProof = erratum?.proofUrl && !sourceDomainExclusion(erratum.proofUrl);
      if (sources.size === 0 || otherProof) continue;
      if ([...sources].every((id) => excludedDocument.has(id))) {
        const domains = [...new Set([...sources].map((id) => domainOf.get(id)))].join(", ");
        onlyExcluded.push(`| ${row.slug} | ${SPEC_KEY[row.field] ?? row.field} | ${JSON.stringify(value)} | ${domains} |`);
      }
    }

    const byDomain = new Map<string, number>();
    for (const doc of excludedDocument.values()) byDomain.set(doc.domain, (byDomain.get(doc.domain) ?? 0) + 1);
    const report = [
      `Copies de pages de domaines exclus (base locale) : ${excludedDocument.size}`,
      ...[...byDomain].map(([domain, count]) => `- ${domain} : ${count} (${sourceDomainExclusion(`https://${domain}/`)?.reason})`),
      "",
      `Valeurs publiées dont toutes les sources sont des domaines exclus : ${onlyExcluded.length}`,
      "",
      "| Composant (slug) | Champ | Valeur | Source(s) |",
      "|---|---|---|---|",
      ...onlyExcluded,
    ].join("\n");
    console.log(report);
    if (out) await writeFile(out, `${report}\n`);

    if (!apply) {
      console.log("\nSimulation : rien n'est effacé (--apply pour effacer les copies).");
      return;
    }
    const ids = [...excludedDocument.values()].filter((doc) => purgeable(doc.url)).map((doc) => doc.id);
    const erased = ids.length
      ? await sql`update private.review_candidate_documents set text = '' where id = any(${ids}::uuid[]) and text <> '' returning id`
      : [];
    let cacheFiles = 0;
    for (const file of await readdir(CACHE_DIR)) {
      if (!file.endsWith(".json") || file === "blocked-hosts.json") continue;
      const full = path.join(CACHE_DIR, file);
      try {
        const cached = JSON.parse(await readFile(full, "utf8")) as { url?: string };
        if (cached.url && purgeable(cached.url)) {
          await rm(full);
          cacheFiles += 1;
        }
      } catch {
        // not a cached response
      }
    }
    console.log(`\nEffacé : texte de ${erased.length} document(s) en base, ${cacheFiles} fichier(s) du cache disque.`);
  } finally {
    await sql.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
