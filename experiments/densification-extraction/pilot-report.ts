// Pilot report of the semi-automatic review (READ-ONLY): real review time
// per fiche vs the estimate of docs/review-semi-automatic-design-2026-10-04.md
// §7.4, and the reviewer's decisions vs the hand-written ground truth
// (dataset.json).
//   node --env-file=.env.local --conditions=react-server --import tsx experiments/densification-extraction/pilot-report.ts --batch pilote-moteurs-2026-10

import { readFile } from "node:fs/promises";
import path from "node:path";
import postgres from "postgres";
import { isLocalProductIngestionDatabase, loadProductIngestionDatabaseConfig } from "../../src/server/product-ingestion/database-config";
import { reviewSecondsFromEvents } from "../../src/server/review-candidates/postgres-review-candidate-repository";
import { sameValue } from "../../src/server/spec-quote-verification/fields";

type Item = { id: string; expected: Record<string, unknown> };

// Recalibrated model, design §7.4 (seconds; means measured on the motor
// pilot). A missing field is counted as left "unknown"; one searched by hand
// costs ~33 s instead.
const ESTIMATE = { fiche: 5, proved: 6, rejectedCandidate: 6, missing: 3 };

function median(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length === 0 ? null : sorted.length % 2 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
}

function matchesTruth(value: unknown, truth: unknown) {
  if (truth && typeof truth === "object" && "oneOf" in (truth as object)) {
    return (truth as { oneOf: unknown[] }).oneOf.some((candidate) => sameValue(value, candidate));
  }
  return sameValue(value ?? null, truth ?? null);
}

async function main() {
  const index = process.argv.indexOf("--batch");
  const batch = index >= 0 ? process.argv[index + 1] : null;
  if (!batch) throw new Error("--batch is required");
  const dataset = JSON.parse(await readFile(path.join(import.meta.dirname, "dataset.json"), "utf8")) as { items: Item[] };
  const truthBySource = new Map(dataset.items.map((item) => [item.id, item.expected]));

  const config = loadProductIngestionDatabaseConfig(process.env);
  if (!isLocalProductIngestionDatabase(config)) throw new Error("local database expected");
  const sql = postgres(config.databaseUrl, { max: 1 });

  try {
    await sql`set default_transaction_read_only = on`;
    const candidates = await sql<Array<{ id: string; target_label: string; status: string; identity: { sourceIds: string[] } }>>`
      select id, target_label, status, identity from private.review_candidates where batch = ${batch} order by target_label
    `;
    const rows = [];
    const decisions: Record<string, number> = {};
    let agree = 0;
    let disagree = 0;
    const disagreements: string[] = [];

    for (const candidate of candidates) {
      const events = await sql<Array<{ event_type: string; created_at: Date }>>`
        select event_type, created_at from private.review_candidate_events where candidate_id = ${candidate.id}
      `;
      const fields = await sql<Array<{ field: string; consolidated_status: string; decision: string | null; decided_value: unknown }>>`
        select field, consolidated_status, decision, decided_value from private.review_candidate_fields where candidate_id = ${candidate.id}
      `;
      const seconds = reviewSecondsFromEvents(events);
      const estimate =
        ESTIMATE.fiche +
        fields.reduce(
          (sum, field) =>
            sum +
            (field.consolidated_status.startsWith("proved")
              ? ESTIMATE.proved
              : field.consolidated_status === "rejected-candidate"
                ? ESTIMATE.rejectedCandidate
                : ESTIMATE.missing),
          0,
        );
      rows.push({ label: candidate.target_label, status: candidate.status, seconds, estimate });

      if (candidate.status !== "validated") continue;
      for (const field of fields) {
        decisions[field.decision ?? "none"] = (decisions[field.decision ?? "none"] ?? 0) + 1;
        // Component truth: first source stating a value for this field.
        // A real lot has no ground truth: only pilots are scored.
        if (!candidate.identity.sourceIds.some((id) => truthBySource.has(id))) continue;
        const truths = candidate.identity.sourceIds.map((id) => truthBySource.get(id)?.[field.field] ?? null);
        const truth = truths.find((value) => value !== null) ?? null;
        // An unsourced value is never counted as proved: it scores as null.
        const value = field.decision === "accepted" || field.decision === "corrected" ? field.decided_value : null;
        if (matchesTruth(value, truth)) agree += 1;
        else {
          disagree += 1;
          disagreements.push(`${candidate.target_label} · ${field.field}: revue ${JSON.stringify(value)} (${field.decision}), vérité ${JSON.stringify(truth)}`);
        }
      }
    }

    const done = rows.filter((row) => row.seconds !== null);
    const real = done.map((row) => row.seconds!);
    const estimated = done.map((row) => row.estimate);
    console.log(`Lot ${batch} : ${candidates.length} fiches, ${done.length} revues terminées`);
    for (const row of rows) {
      console.log(`  ${row.label.padEnd(44)} ${row.status.padEnd(10)} réel ${row.seconds ?? "—"} s · estimé ${row.estimate} s`);
    }
    if (done.length) {
      console.log(
        `Temps réel : moyenne ${Math.round(real.reduce((a, b) => a + b, 0) / real.length)} s, médiane ${median(real)} s, max ${Math.max(...real)} s`,
      );
      console.log(`Estimation §7.4 sur les mêmes fiches : moyenne ${Math.round(estimated.reduce((a, b) => a + b, 0) / estimated.length)} s`);
    }
    console.log(`Décisions : ${JSON.stringify(decisions)}`);
    // What the post-pilot review screen changed (docs/review-semi-automatic-pilot-2026-10.md).
    const [usage] = await sql<Array<{ auto_unknown: number; resets: number; verified: number; confirmed: number; added: number }>>`
      select
        (select count(*) from private.review_candidate_events e where e.candidate_id = any(${candidates.map((c) => c.id)}::uuid[])
           and e.event_type = 'field-decision' and (e.payload->>'auto')::boolean)::int as auto_unknown,
        (select count(*) from private.review_candidate_events e where e.candidate_id = any(${candidates.map((c) => c.id)}::uuid[])
           and e.event_type = 'field-reset')::int as resets,
        (select count(*) from private.review_candidate_fields f where f.candidate_id = any(${candidates.map((c) => c.id)}::uuid[])
           and f.decision = 'corrected' and f.human_quote_verified)::int as verified,
        (select count(*) from private.review_candidate_fields f where f.candidate_id = any(${candidates.map((c) => c.id)}::uuid[])
           and f.decision = 'corrected' and not f.human_quote_verified)::int as confirmed,
        (select count(*) from private.review_candidate_documents d where d.candidate_id = any(${candidates.map((c) => c.id)}::uuid[])
           and d.source_key like 'ajout-%')::int as added
    `;
    console.log(
      `Corrections : ${usage!.verified} vérifiées, ${usage!.confirmed} confirmées à la main · sources ajoutées par URL : ${usage!.added} · ` +
        `« Inconnu » automatiques : ${usage!.auto_unknown} · décisions annulées : ${usage!.resets}`,
    );
    console.log(`Accord avec la vérité terrain : ${agree}/${agree + disagree}`);
    for (const line of disagreements) console.log(`  ✗ ${line}`);
  } finally {
    await sql.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
