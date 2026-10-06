// Lists, for a review batch, the fiches whose source offers several
// polarizations, and whether the fiche represents ONE of them (READ-ONLY).
//   node --env-file=.env.local --conditions=react-server --import tsx experiments/densification-extraction/polarization-audit.ts --batch lot-antennes-mmcx-2026-10
//
// A fiche represents one polarization when its variant key has one. That key
// comes from the structured variant titles (or the product title of a listing
// sold in one polarization); the text may still say "Polarization: LHCP or
// RHCP" for the product family.

import postgres from "postgres";
import { isLocalProductIngestionDatabase, loadProductIngestionDatabaseConfig } from "../../src/server/product-ingestion/database-config";
import { createPostgresReviewCandidateRepository } from "../../src/server/review-candidates/postgres-review-candidate-repository";
import { parseSpecQuote } from "../../src/server/spec-quote-parsing/spec-quote-parsers";

function polarizations(text: string): string[] {
  const parsed = parseSpecQuote("polarization", text);
  return parsed.kind === "value" ? [parsed.value as string] : parsed.kind === "ambiguous" ? (parsed.values as string[]) : [];
}

// "1x RHCP + 1x LHCP", "one RHCP and one LHCP": a pack holding one of each.
const MIXED_PACK = /\b1\s*x?\s*(?:rhcp|lhcp)\b.{0,40}\b1\s*x?\s*(?:rhcp|lhcp)\b|\b(?:one|1)\s+(?:rhcp|lhcp)\s+(?:and|&|\+)\s+(?:one|1)\s+(?:rhcp|lhcp)\b|rhcp\s*\+\s*lhcp|lhcp\s*\+\s*rhcp/i;

async function main() {
  const index = process.argv.indexOf("--batch");
  const batch = index >= 0 ? process.argv[index + 1] : null;
  if (!batch) throw new Error("--batch is required");
  const config = loadProductIngestionDatabaseConfig(process.env);
  if (!isLocalProductIngestionDatabase(config)) throw new Error("local database expected");
  const sql = postgres(config.databaseUrl, { max: 1 });
  const repository = createPostgresReviewCandidateRepository({ sql });

  try {
    await sql`set default_transaction_read_only = on`;
    const rows = [];
    for (const summary of await repository.listCandidates(batch)) {
      const detail = (await repository.getCandidate(summary.id))!;
      const identity = detail.candidate.identity as { sourceIds?: string[]; variant?: { polarization?: string } };
      const titles = detail.documents.flatMap((document) => document.variantTitles ?? []);
      const offered = [...new Set(detail.documents.flatMap((document) => [...titles, ...document.text.split("\n")].flatMap(polarizations)))];
      const structured = [...new Set(titles.flatMap(polarizations))];
      const pack = detail.documents.some((document) => MIXED_PACK.test(document.text));
      const decided = detail.fields.find((field) => field.field === "polarization");
      rows.push({
        id: identity.sourceIds?.[0] ?? "?",
        label: detail.candidate.targetLabel,
        status: summary.status,
        key: identity.variant?.polarization ?? null,
        offered,
        structured,
        pack,
        decision: decided?.decision ? `${decided.decision} ${JSON.stringify(decided.decidedValue)}` : "—",
      });
    }

    const several = rows.filter((row) => row.offered.length >= 2);
    console.log(`Lot ${batch} : ${rows.length} fiches, ${several.length} dont la source cite plusieurs polarisations`);
    console.log(`  fiche sans polarisation dans sa clé alors que la source en cite plusieurs : ${several.filter((row) => !row.key).length}`);
    console.log(`  pack mixte annoncé (une de chaque) : ${rows.filter((row) => row.pack).length}\n`);
    for (const row of several) {
      const origin = row.structured.length >= 2 ? "variantes structurées" : row.structured.length === 1 ? "variante structurée" : "titre du produit";
      console.log(
        `${row.id} [${row.status}] ${row.label}\n   clé : ${row.key ?? "AUCUNE"} (${origin}) · la source cite : ${row.offered.join(", ")}${row.pack ? " · PACK MIXTE" : ""} · décision polarisation : ${row.decision}`,
      );
    }
  } finally {
    await sql.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
