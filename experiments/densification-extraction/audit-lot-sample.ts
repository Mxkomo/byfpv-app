// Sample check of a reviewed lot (READ-ONLY): draws a reproducible,
// stratified sample of the reviewer's field decisions and prints, for each
// one, everything needed to re-check it against the stored source: the
// decision and its value, the evidence (quote in its line, or the structured
// variant titles), the other lines of the source that state the field, and
// what the pipeline proposed.
//   node --env-file=.env.local --conditions=react-server --import tsx experiments/densification-extraction/audit-lot-sample.ts \
//     --batch lot-antennes-mmcx-2026-10 [--size 25] [--seed 2026]
//
// Strata: every hand decision is more likely to be wrong than a proved value
// validated at a glance, so the sample takes ALL corrections, retained
// candidates, target-variant decisions and unknowns on a field that had a
// candidate (up to half the sample), then fills with validated proved values.

import postgres from "postgres";
import { isLocalProductIngestionDatabase, loadProductIngestionDatabaseConfig } from "../../src/server/product-ingestion/database-config";
import { createPostgresReviewCandidateRepository } from "../../src/server/review-candidates/postgres-review-candidate-repository";
import { fieldStatements } from "../../src/server/review-candidates/review-candidate-guards";
import { getReviewFieldDefinition } from "../../src/server/review-candidates/review-candidate-fields";

function arg(name: string, fallback: string | null = null) {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1]! : fallback;
}

// Small deterministic PRNG (mulberry32): the same seed draws the same sample.
function random(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: T[], next: () => number) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(next() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

async function main() {
  const batch = arg("batch");
  const size = Number(arg("size", "25"));
  const next = random(Number(arg("seed", "2026")));
  if (!batch) throw new Error("--batch is required");
  const config = loadProductIngestionDatabaseConfig(process.env);
  if (!isLocalProductIngestionDatabase(config)) throw new Error("local database expected");
  const sql = postgres(config.databaseUrl, { max: 1 });
  const repository = createPostgresReviewCandidateRepository({ sql });

  try {
    await sql`set default_transaction_read_only = on`;
    const decisions = [];
    for (const summary of await repository.listCandidates(batch)) {
      if (summary.status !== "validated") continue;
      const detail = (await repository.getCandidate(summary.id))!;
      const events = (await sql`
        select field, payload from private.review_candidate_events
        where candidate_id = ${summary.id} and event_type = 'field-decision' order by created_at
      `) as Array<{ field: string; payload: { action?: string; auto?: boolean } }>;
      for (const field of detail.fields) {
        if (!field.decision) continue;
        const last = events.filter((event) => event.field === field.field).at(-1)?.payload;
        const action = last?.auto ? "unknown-auto" : (last?.action ?? field.decision);
        decisions.push({ detail, field, action });
      }
    }

    const hand = decisions.filter(({ field, action }) =>
      action === "correct" ||
      action === "accept-candidate" ||
      action === "accept-variant" ||
      action === "unsourced" ||
      (field.decision === "unknown" && field.claims.length > 0),
    );
    const proved = decisions.filter(({ action }) => action === "accept");
    // Every unsourced value is always in the sample, then the other hand
    // decisions up to half the sample.
    const unsourced = hand.filter(({ action }) => action === "unsourced");
    const sample = [...unsourced, ...shuffle(hand.filter(({ action }) => action !== "unsourced"), next).slice(0, Math.max(0, Math.ceil(size / 2) - unsourced.length))];
    sample.push(...shuffle(proved, next).slice(0, size - sample.length));

    const counts = Object.entries(
      decisions.reduce<Record<string, number>>((all, { action }) => ({ ...all, [action]: (all[action] ?? 0) + 1 }), {}),
    );
    console.log(`Lot ${batch} : ${decisions.length} décisions (${counts.map(([action, count]) => `${action} ${count}`).join(", ")})`);
    console.log(`Échantillon : ${sample.length} (${sample.filter((entry) => hand.includes(entry)).length} décisions à la main, reste en valeurs prouvées)\n`);

    sample.forEach(({ detail, field, action }, index) => {
      // A batch imported before a field change keeps its old field name.
      const definition = getReviewFieldDefinition(detail.candidate.category, field.field);
      const label = definition?.label ?? field.field;
      const document = detail.documents.find((candidate) => candidate.id === field.humanQuoteDocumentId) ?? detail.documents[0]!;
      const line = field.humanQuote
        ? document.text.split("\n").find((candidate) => candidate.toLowerCase().includes(field.humanQuote!.toLowerCase().slice(0, 40)))
        : null;
      console.log(`#${index + 1} ${detail.candidate.targetLabel} · ${label}`);
      console.log(`   décision : ${action} → ${JSON.stringify(field.decidedValue)}   (pipeline : ${field.consolidatedStatus} ${JSON.stringify(field.consolidatedValue)})`);
      console.log(`   clé de variante de la fiche : ${JSON.stringify(detail.candidate.identity.variant ?? null)}`);
      if (field.unsourcedJustification) console.log(`   SANS SOURCE — justification : « ${field.unsourcedJustification} »`);
      if (field.humanQuote) console.log(`   preuve : « ${field.humanQuote} »${line && line !== field.humanQuote ? `\n   ligne  : « ${line.slice(0, 200)} »` : ""}`);
      for (const claim of field.claims) console.log(`   candidat : ${JSON.stringify(claim.value)} ${claim.verdict}${claim.reason ? ` (${claim.reason})` : ""} « ${claim.quote.slice(0, 120)} »`);
      const statements = fieldStatements(field.field as Parameters<typeof fieldStatements>[0], detail.documents);
      const values = [...new Set(statements.map((statement) => JSON.stringify(statement.value)))];
      console.log(
        `   lignes des sources qui énoncent le champ : ${statements.length} (valeurs ${values.join(", ") || "—"})${statements
          .slice(0, 3)
          .map((statement) => `\n     « ${statement.line.slice(0, 100)} » → ${JSON.stringify(statement.value)}`)
          .join("")}`,
      );
      console.log(`   source : ${document.url} (${document.text.length} car.)${document.variantTitles ? ` · variantes : ${document.variantTitles.join(" ; ").slice(0, 160)}` : ""}\n`);
    });
  } finally {
    await sql.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
