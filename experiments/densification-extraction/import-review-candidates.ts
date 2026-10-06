// Imports pipeline results as candidate fiches for the semi-automatic review
// (/review/candidates). LOCAL database only; writes only the
// private.review_candidate* tables; never publishes anything.
//
//   node --conditions=react-server --import tsx experiments/densification-extraction/import-review-candidates.ts \
//     --batch pilote-moteurs-2026-10 --ids N20,N21,…   [--model opus --run 1] [--apply]
//   or, for a real lot built by discover-antennas.ts (all its sources):
//     --batch lot-antennes-mmcx-2026-10 --lot antennes-mmcx-2026-10 --raw-tag extract-v3 [--apply]
//
// Per source: the cached model output, the quote parsers, the strict verifier
// and the attribution guards (same as run-eval --parsers quote). Per
// component (sources sharing a slug): consolidation of the accepted values.
// A candidate that already exists in the batch is left untouched.

import { readFile } from "node:fs/promises";
import path from "node:path";
import postgres from "postgres";
import { isLocalProductIngestionDatabase, loadProductIngestionDatabaseConfig } from "../../src/server/product-ingestion/database-config";
import { REVIEW_CANDIDATE_FIELDS, type ReviewCandidateCategory } from "../../src/server/review-candidates/review-candidate-fields";
import { locateQuote } from "../../src/server/review-candidates/review-candidate-quotes";
import type { TargetIdentity } from "../../src/server/spec-quote-verification/attribution-guards";
import { consolidateField, isManufacturerSource } from "./consolidation";
import { loadDocument, type SourceDocument } from "./documents";
import { fieldProposal, type ExtractionRun } from "./extract";
import { selectParsers, verifyClaim } from "../../src/server/spec-quote-verification/verifier";

type Source = {
  id: string;
  slug: string;
  category: ReviewCandidateCategory;
  target: string;
  url: string;
  kind: "shopify" | "html";
  identity: TargetIdentity;
};

const DIR = import.meta.dirname;

function arg(name: string, fallback: string | null = null) {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1]! : fallback;
}

async function main() {
  const batch = arg("batch");
  const lot = arg("lot");
  const rawTag = arg("raw-tag");
  const model = arg("model", "opus")!;
  const run = arg("run", "1")!;
  const apply = process.argv.includes("--apply");
  selectParsers("quote");
  const all = JSON.parse(
    await readFile(lot ? path.join(DIR, "lots", `${lot}.json`) : path.join(DIR, "sources.json"), "utf8"),
  ) as Source[];
  const ids = lot ? all.map((source) => source.id) : (arg("ids")?.split(",").map((id) => id.trim()).filter(Boolean) ?? []);
  if (!batch || ids.length === 0) throw new Error("--batch and --ids (or --lot) are required");
  const sources = ids.map((id) => {
    const source = all.find((candidate) => candidate.id === id);
    if (!source) throw new Error(`unknown source ${id}`);
    return source;
  });
  const bySlug = new Map<string, Source[]>();
  for (const source of sources) bySlug.set(source.slug, [...(bySlug.get(source.slug) ?? []), source]);

  const config = loadProductIngestionDatabaseConfig(process.env);
  if (!isLocalProductIngestionDatabase(config)) throw new Error("local database expected");
  const sql = postgres(config.databaseUrl, { max: 1 });

  try {
    for (const group of bySlug.values()) {
      const category = group[0]!.category;
      const label = group[0]!.target;
      const documents = new Map<string, SourceDocument>();
      const runs = new Map<string, ExtractionRun>();
      for (const source of group) {
        documents.set(source.id, await loadDocument(source.url, source.kind));
        runs.set(
          source.id,
          JSON.parse(await readFile(path.join(DIR, "results", "raw", rawTag ? `${model}@${rawTag}` : model, `${source.id}.r${run}.json`), "utf8")) as ExtractionRun,
        );
      }

      const fields = REVIEW_CANDIDATE_FIELDS[category].map((definition, position) => {
        const claims = group.flatMap((source) => {
          const output = runs.get(source.id)!.output;
          const proposal = output?.targetFound === false ? null : fieldProposal(output, definition.field);
          if (!proposal || proposal.value === null || proposal.value === undefined || !proposal.quote) return [];
          const doc = documents.get(source.id)!;
          const verdict = verifyClaim({
            category,
            claim: { field: definition.field, value: proposal.value, quote: proposal.quote },
            doc,
            targetVariant: output?.targetVariant ?? null,
            strict: true,
            identity: source.identity,
          });
          const at = locateQuote(doc.text, proposal.quote);
          return [
            {
              sourceId: source.id,
              value: verdict.accepted ? verdict.value : proposal.value,
              quote: proposal.quote,
              quoteStart: at?.start ?? null,
              quoteEnd: at?.end ?? null,
              verdict: verdict.accepted ? ("accepted" as const) : ("rejected" as const),
              reason: verdict.accepted ? null : verdict.reason,
              quoteLine: at ? doc.text.slice(doc.text.lastIndexOf("\n", at.start) + 1, doc.text.indexOf("\n", at.end) === -1 ? undefined : doc.text.indexOf("\n", at.end)) : null,
            },
          ];
        });
        const consolidated = consolidateField(
          group.map((source) => {
            const claim = claims.find((candidate) => candidate.sourceId === source.id && candidate.verdict === "accepted");
            return { sourceId: source.id, url: source.url, brand: source.identity.brand, value: claim?.value ?? null, quoteLine: claim?.quoteLine ?? null };
          }),
        );
        const status =
          consolidated.status === "missing" && claims.some((claim) => claim.verdict === "rejected")
            ? "rejected-candidate"
            : consolidated.status;
        return { definition, position, status, value: consolidated.value, claims };
      });

      console.log(`${label} [${group.map((source) => source.id).join("+")}]`);
      for (const field of fields) {
        console.log(`  ${field.definition.field}: ${field.status} ${JSON.stringify(field.value)} (${field.claims.length} citation(s))`);
      }
      if (!apply) continue;

      await sql.begin(async (transaction) => {
        const existing = await transaction`
          select id from private.review_candidates where batch = ${batch} and target_label = ${label}
        `;
        if (existing.length) {
          console.log("  déjà importée, laissée telle quelle");
          return;
        }
        const [candidate] = await transaction`
          insert into private.review_candidates (batch, category, target_label, identity)
          values (${batch}, ${category}, ${label}, ${transaction.json({ ...group[0]!.identity, sourceIds: group.map((source) => source.id), slug: group[0]!.slug } as never)})
          returning id
        `;
        const documentIds = new Map<string, string>();
        for (const source of group) {
          const doc = documents.get(source.id)!;
          const [row] = await transaction`
            insert into private.review_candidate_documents
              (candidate_id, source_key, url, domain, role, http_status, text, text_sha256, fetched_at, variant_titles)
            values (${candidate!.id}, ${source.id}, ${source.url}, ${new URL(source.url).host},
                    ${isManufacturerSource(source.identity.brand, source.url) ? "manufacturer" : "retailer"},
                    ${doc.status}, ${doc.text}, ${doc.textSha256}, ${doc.fetchedAt},
                    ${doc.shopify ? transaction.json(doc.shopify.variants.map((variant) => variant.title) as never) : null})
            returning id
          `;
          documentIds.set(source.id, row!.id);
        }
        for (const field of fields) {
          await transaction`
            insert into private.review_candidate_fields
              (candidate_id, field, position, compatibility, consolidated_status, consolidated_value, claims)
            values (${candidate!.id}, ${field.definition.field}, ${field.position}, ${field.definition.compatibility},
                    ${field.status}, ${field.value === null ? null : transaction.json(field.value as never)},
                    ${transaction.json(
                      field.claims.map((claim) => ({
                        documentId: documentIds.get(claim.sourceId),
                        value: claim.value,
                        quote: claim.quote,
                        quoteStart: claim.quoteStart,
                        quoteEnd: claim.quoteEnd,
                        verdict: claim.verdict,
                        reason: claim.reason,
                      })) as never,
                    )})
          `;
        }
        console.log(`  importée (${candidate!.id})`);
      });
    }
  } finally {
    await sql.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
