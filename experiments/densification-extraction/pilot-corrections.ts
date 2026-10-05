// Post-pilot corrections of the batch pilote-moteurs-2026-10 (decided
// 2026-10-05 after reading pilot-report.ts). LOCAL database only; dry run
// unless --apply.
//
//   node --env-file=.env.local --conditions=react-server --import tsx experiments/densification-extraction/pilot-corrections.ts [--apply]
//
// The 13 "corrected" fields of the pilot were all saved as unverified: none
// of their quotes is in the stored source text. Each one is rewritten
// without reopening the fiche (the review time stays as measured), and the
// rewrite is logged as a field-decision event carrying the previous decision.

import postgres from "postgres";
import { isLocalProductIngestionDatabase, loadProductIngestionDatabaseConfig } from "../../src/server/product-ingestion/database-config";

const BATCH = "pilote-moteurs-2026-10";
const REASON = "pilot-correction-2026-10-05";

type Correction = { label: string; field: string; previous: unknown; to: "unknown" | "accept-proved"; why: string };

const NO_QUOTE = "citation absente du texte de la source enregistrée";

const CORRECTIONS: Correction[] = [
  { label: "DeepSpace Aether 1404 4600KV", field: "shaftDiameterMm", previous: 2, to: "unknown", why: NO_QUOTE },
  { label: "EMAX Pro Series 2810 950KV", field: "shaftDiameterMm", previous: 4, to: "unknown", why: NO_QUOTE },
  { label: "Flywoo NIN 1404 V2 2750KV", field: "shaftDiameterMm", previous: 4, to: "unknown", why: NO_QUOTE },
  { label: "Hamo Hobby 2207, 1950KV", field: "shaftDiameterMm", previous: 5, to: "unknown", why: NO_QUOTE },
  { label: "Hamo Hobby 2306, 1750KV", field: "shaftDiameterMm", previous: 5, to: "unknown", why: NO_QUOTE },
  { label: "HGLRC MY 3115 900KV", field: "shaftDiameterMm", previous: 5, to: "unknown", why: NO_QUOTE },
  { label: "HGLRC Specter 2004 1800KV", field: "shaftDiameterMm", previous: 2, to: "unknown", why: NO_QUOTE },
  { label: "HGLRC Specter 2806.5, 1350KV", field: "shaftDiameterMm", previous: 3, to: "unknown", why: NO_QUOTE },
  { label: "T-Motor V3115, KV900", field: "shaftDiameterMm", previous: 5, to: "unknown", why: NO_QUOTE },
  { label: "HGLRC Specter 1404, 4800KV", field: "shaftDiameterMm", previous: 2, to: "unknown", why: "la page n’énonce l’arbre (M1.5) que pour la variante 5500KV" },
  { label: "T-Motor F40 Pro V, 1950KV", field: "statorDiameterMm", previous: 23, to: "unknown", why: "aucune des deux sources n’énonce la taille du stator" },
  { label: "T-Motor F40 Pro V, 1950KV", field: "statorHeightMm", previous: 6.8, to: "unknown", why: "aucune des deux sources n’énonce la taille du stator" },
  { label: "Axisflying AF223 2203.5, 2910KV", field: "statorHeightMm", previous: 3, to: "accept-proved", why: "valeur prouvée 3.5 rétablie (le moteur est un 2203.5)" },
];

async function main() {
  const apply = process.argv.includes("--apply");
  const config = loadProductIngestionDatabaseConfig(process.env);
  if (!isLocalProductIngestionDatabase(config)) throw new Error("local database expected");
  const sql = postgres(config.databaseUrl, { max: 1 });

  try {
    await sql.begin(async (transaction) => {
      for (const correction of CORRECTIONS) {
        const [row] = (await transaction`
          select f.candidate_id, f.consolidated_status, f.consolidated_value, f.decision, f.decided_value, f.human_quote
          from private.review_candidate_fields f
          join private.review_candidates c on c.id = f.candidate_id
          where c.batch = ${BATCH} and c.target_label = ${correction.label} and f.field = ${correction.field}
          for update
        `) as Array<{
          candidate_id: string; consolidated_status: string; consolidated_value: unknown;
          decision: string | null; decided_value: unknown; human_quote: string | null;
        }>;
        if (!row) throw new Error(`${correction.label} · ${correction.field}: introuvable`);

        const target =
          correction.to === "unknown"
            ? { decision: "unknown", value: null }
            : { decision: "accepted", value: row.consolidated_value };
        const line = `${correction.label} · ${correction.field}: ${row.decision} ${JSON.stringify(row.decided_value)} → ${target.decision} ${JSON.stringify(target.value)}`;

        if (row.decision === target.decision && JSON.stringify(row.decided_value) === JSON.stringify(target.value)) {
          console.log(`  = ${line} (déjà fait)`);
          continue;
        }
        if (row.decision !== "corrected" || JSON.stringify(row.decided_value) !== JSON.stringify(correction.previous)) {
          throw new Error(`${line}: état inattendu (attendu corrected ${JSON.stringify(correction.previous)})`);
        }
        if (correction.to === "accept-proved" && !row.consolidated_status.startsWith("proved")) {
          throw new Error(`${line}: aucune valeur prouvée à rétablir`);
        }
        console.log(`  ${apply ? "✓" : "·"} ${line} — ${correction.why}`);

        await transaction`
          update private.review_candidate_fields
          set decision = ${target.decision},
              decided_value = ${target.value === null ? null : transaction.json(target.value as never)},
              human_quote = null, human_quote_document_id = null, human_quote_verified = null, decided_at = now()
          where candidate_id = ${row.candidate_id} and field = ${correction.field}
        `;
        await transaction`
          insert into private.review_candidate_events (candidate_id, field, event_type, payload)
          values (${row.candidate_id}, ${correction.field}, 'field-decision', ${transaction.json({
            decision: target.decision,
            value: target.value,
            action: correction.to === "unknown" ? "unknown" : "accept",
            correction: REASON,
            why: correction.why,
            previous: { decision: row.decision, value: row.decided_value, humanQuote: row.human_quote },
          } as never)})
        `;
      }
      if (!apply) throw new DryRun();
    });
    console.log(apply ? "Corrections appliquées." : "");
  } catch (error) {
    if (!(error instanceof DryRun)) throw error;
    console.log("Simulation seulement (rien n’est écrit) : relancer avec --apply.");
  } finally {
    await sql.end();
  }
}

class DryRun extends Error {}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
