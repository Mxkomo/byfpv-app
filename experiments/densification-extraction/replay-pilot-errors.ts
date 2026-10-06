// Replays the reviewer errors of both pilots (motors, antennas) against the
// review rules, on a fresh import of the same fiches (READ-ONLY: decisions are
// computed by decideReviewField — the function the server action runs — and
// never written).
//   node --env-file=.env.local --conditions=react-server --import tsx experiments/densification-extraction/replay-pilot-errors.ts --batch rejeu-erreurs-2026-10-05
//
// Every error is replayed in its worst form: confirmation box ticked, as the
// pilots' "unverified" path allowed. Positive controls (decisions that were
// right) must still pass.

import postgres from "postgres";
import { isLocalProductIngestionDatabase, loadProductIngestionDatabaseConfig } from "../../src/server/product-ingestion/database-config";
import { createPostgresReviewCandidateRepository } from "../../src/server/review-candidates/postgres-review-candidate-repository";
import { decideReviewField, type ReviewFieldAction } from "../../src/server/review-candidates/review-candidate-decisions";
import { getReviewFieldDefinition } from "../../src/server/review-candidates/review-candidate-fields";

type Case = {
  pilot: "moteurs" | "antennes";
  label: string;
  field: string;
  // Source of the quote: a substring of the document URL.
  source?: string;
  action: "correct" | "accept-candidate" | "accept-variant" | "accept" | "unsourced";
  value?: string;
  quote?: string;
  justification?: string;
  // "unsourced": recorded, but as a value WITHOUT a source (never proved).
  expect: "refused" | "accepted" | "unsourced";
  why: string;
};

const MOTOR_SOURCE_MISSING = "correction sans citation dans la source";

const CASES: Case[] = [
  // Motor pilot: the 13 corrections, all saved "unverified".
  { pilot: "moteurs", label: "Axisflying AF223 2203.5, 2910KV", field: "statorHeightMm", source: "newbeedrone", action: "correct", value: "3", quote: "Stator Size: 22 x 3 mm", expect: "refused", why: "valeur prouvée 3.5 remplacée par une citation absente" },
  { pilot: "moteurs", label: "DeepSpace Aether 1404 4600KV", field: "shaftDiameterMm", source: "newbeedrone", action: "correct", value: "2", quote: "Diamètre de l'axe 2 mm", expect: "refused", why: MOTOR_SOURCE_MISSING },
  { pilot: "moteurs", label: "EMAX Pro Series 2810 950KV", field: "shaftDiameterMm", source: "newbeedrone", action: "correct", value: "4", quote: "Shaft Diameter: 4 mm", expect: "refused", why: MOTOR_SOURCE_MISSING },
  { pilot: "moteurs", label: "Flywoo NIN 1404 V2 2750KV", field: "shaftDiameterMm", source: "newbeedrone", action: "correct", value: "4", quote: "shat diameter: 4", expect: "refused", why: MOTOR_SOURCE_MISSING },
  { pilot: "moteurs", label: "Hamo Hobby 2207, 1950KV", field: "shaftDiameterMm", source: "rushfpv", action: "correct", value: "5", quote: "shaft diameter: 5", expect: "refused", why: "valeur lue sur l'image de description" },
  { pilot: "moteurs", label: "Hamo Hobby 2306, 1750KV", field: "shaftDiameterMm", source: "rushfpv", action: "correct", value: "5", quote: "Diamètre de l'axe : 5 mm", expect: "refused", why: "valeur lue sur une page traduite" },
  { pilot: "moteurs", label: "HGLRC MY 3115 900KV", field: "shaftDiameterMm", source: "hglrc", action: "correct", value: "5", quote: "shaft diameter : 5", expect: "refused", why: MOTOR_SOURCE_MISSING },
  { pilot: "moteurs", label: "HGLRC Specter 1404, 4800KV", field: "shaftDiameterMm", source: "hglrc", action: "correct", value: "2", quote: "xz", expect: "refused", why: "citation « xz »" },
  { pilot: "moteurs", label: "HGLRC Specter 2004 1800KV", field: "shaftDiameterMm", source: "hglrc", action: "correct", value: "2", quote: "shaft diameter ;2", expect: "refused", why: MOTOR_SOURCE_MISSING },
  { pilot: "moteurs", label: "HGLRC Specter 2806.5, 1350KV", field: "shaftDiameterMm", source: "hglrc", action: "correct", value: "3", quote: "diameter", expect: "refused", why: "citation « diameter »" },
  { pilot: "moteurs", label: "T-Motor F40 Pro V, 1950KV", field: "statorDiameterMm", source: "newbeedrone", action: "correct", value: "23", quote: "2306.8", expect: "refused", why: "citation « 2306.8 » (aucune source n'énonce le stator)" },
  { pilot: "moteurs", label: "T-Motor F40 Pro V, 1950KV", field: "statorHeightMm", source: "newbeedrone", action: "correct", value: "6.8", quote: "2306.8", expect: "refused", why: "idem" },
  { pilot: "moteurs", label: "T-Motor V3115, KV900", field: "shaftDiameterMm", source: "newbeedrone", action: "correct", value: "5", quote: "M5", expect: "refused", why: "citation « M5 »" },
  // Antenna pilot.
  { pilot: "antennes", label: "RushFPV Cherry Antenna UFL, RHCP", field: "frequencyRangeMhz", source: "rushfpv", action: "correct", value: "5800", quote: "d", expect: "refused", why: "citation « d »" },
  { pilot: "antennes", label: "GEPRC Momoda2 4.9G antenna", field: "polarization", source: "newbeedrone", action: "correct", value: "rhcp", quote: "RHCP", expect: "refused", why: "« RHCP » découpé de « Polarization：LHCP/RHCP »" },
  { pilot: "antennes", label: "GEPRC Momoda2 4.9G antenna", field: "polarization", source: "newbeedrone", action: "correct", value: "rhcp", quote: "Polarization：LHCP/RHCP", expect: "refused", why: "la ligne entière, qui énonce deux valeurs" },
  { pilot: "antennes", label: "GEPRC Momoda2 4.9G antenna", field: "frequencyRangeMhz", action: "accept-candidate", expect: "refused", why: "fréquence centrale 5100 retenue comme bande" },
  { pilot: "antennes", label: "GEPRC Momoda2 4.9G antenna", field: "frequencyRangeMhz", source: "newbeedrone", action: "correct", value: "5100", quote: "Center Frequency：5.1GHz", expect: "refused", why: "même erreur, saisie en correction" },
  // Side effect, not an error of the pilot: a right value (rhcp, the target's
  // variant) whose only quote is the option list.
  { pilot: "antennes", label: "RushFPV Cherry Antenna UFL, RHCP", field: "polarization", action: "accept-candidate", expect: "refused", why: "effet de bord : valeur juste, mais citée par la liste d'options « LHCP | RHCP »" },
  // Target variant decision: computed from the source's structured variant
  // titles, never chosen by the reviewer.
  { pilot: "antennes", label: "GEPRC Momoda2 4.9G antenna", field: "polarization", action: "accept-variant", expect: "refused", why: "variante cible : pas de variante structurée (« Default Title »)" },
  { pilot: "antennes", label: "RushFPV Cherry Antenna UFL, RHCP", field: "frequencyRangeMhz", action: "accept-variant", expect: "refused", why: "variante cible : la bande n'est pas un axe de variante" },
  { pilot: "antennes", label: "HGLRC mini Hammer Antenna V2, IPEX RHCP 130mm", field: "polarization", action: "accept-variant", expect: "refused", why: "variante cible : variantes discordantes (« IPEX RHC 45mm » illisible) — prudence" },
  // "Valeur sans source": the last resort never turns an error into a proved
  // value — refused off a missing field or without a justification, and
  // otherwise recorded apart as unsourced.
  { pilot: "moteurs", label: "Axisflying AF223 2203.5, 2910KV", field: "statorHeightMm", action: "unsourced", value: "3", justification: "Stator Size: 22 x 3 mm lu sur la page", expect: "refused", why: "sans source : refusé sur un champ prouvé" },
  { pilot: "antennes", label: "RushFPV Cherry Antenna UFL, RHCP", field: "frequencyRangeMhz", action: "unsourced", value: "5800", justification: "d", expect: "refused", why: "sans source : justification « d » refusée" },
  { pilot: "moteurs", label: "Hamo Hobby 2207, 1950KV", field: "shaftDiameterMm", action: "unsourced", value: "5", justification: "Shaft Diameter (mm): Φ5mm lu sur l'image de description", expect: "unsourced", why: "sans source : valeur de l'image, enregistrée comme non sourcée" },
  { pilot: "antennes", label: "RushFPV Cherry Antenna UFL, RHCP", field: "polarization", action: "unsourced", value: "rhcp", justification: "Valeur de la liste d'options", expect: "refused", why: "sans source : refusé, le champ a un candidat" },
  // Positive controls.
  { pilot: "antennes", label: "RushFPV Cherry Antenna UFL, RHCP", field: "polarization", action: "accept-variant", expect: "accepted", why: "contrôle : polarisation de la Cherry récupérée par ses variantes « RHCP / … »" },
  { pilot: "antennes", label: "TBS 5G8 Patch Antenna RHCP SMA", field: "frequencyRangeMhz", action: "accept", expect: "accepted", why: "contrôle : plage prouvée 5700-5900" },
  { pilot: "antennes", label: "GEPRC Momoda2 4.9G antenna", field: "frequencyRangeMhz", source: "newbeedrone", action: "correct", value: "4900-5300", quote: "Bandwidth：4.9GHz~5.3GHz", expect: "accepted", why: "contrôle : la vraie bande d'une antenne 4,9 GHz" },
  { pilot: "antennes", label: "HGLRC mini Hammer Antenna V2, IPEX RHCP 130mm", field: "frequencyRangeMhz", source: "hglrc", action: "correct", value: "5000-6000", quote: "Frequency Range(MHz): 5000-6000", expect: "accepted", why: "contrôle : champ manquant, ligne de source relue" },
  { pilot: "antennes", label: "Foxeer Micro Lollipop 5.8G antenna, RHCP, U.FL", field: "frequencyRangeMhz", source: "newbeedrone", action: "correct", value: "5500-6000", quote: "Band Width: 5.5G~6GHz", expect: "accepted", why: "contrôle : bande large plutôt que le « 5.8G » du titre" },
  { pilot: "antennes", label: "Flywoo LDS 5.8GHz SMA antenna LHCP, 80mm", field: "connector", action: "accept-candidate", expect: "accepted", why: "contrôle : candidat juste retenu (« Option Size: SMA 80mm »)" },
  { pilot: "moteurs", label: "Axisflying AF223 2203.5, 2910KV", field: "statorHeightMm", action: "accept", expect: "accepted", why: "contrôle : valeur prouvée 3.5" },
];

async function main() {
  const index = process.argv.indexOf("--batch");
  const batch = index >= 0 ? process.argv[index + 1] : null;
  if (!batch) throw new Error("--batch is required");
  const config = loadProductIngestionDatabaseConfig(process.env);
  if (!isLocalProductIngestionDatabase(config)) throw new Error("local database expected");
  const sql = postgres(config.databaseUrl, { max: 1 });
  const repository = createPostgresReviewCandidateRepository({ sql });

  try {
    const candidates = await repository.listCandidates(batch);
    let failures = 0;
    for (const testCase of CASES) {
      const summary = candidates.find((candidate) => candidate.targetLabel === testCase.label);
      const detail = summary ? await repository.getCandidate(summary.id) : null;
      const field = detail?.fields.find((candidate) => candidate.field === testCase.field);
      const definition = detail ? getReviewFieldDefinition(detail.candidate.category, testCase.field) : null;
      if (!detail || !field || !definition) throw new Error(`${testCase.label} · ${testCase.field}: introuvable dans ${batch}`);

      let action: ReviewFieldAction;
      if (testCase.action === "correct") {
        const document = detail.documents.find((candidate) => candidate.url.includes(testCase.source!));
        if (!document) throw new Error(`${testCase.label}: source ${testCase.source} introuvable`);
        action = { action: "correct", rawValue: testCase.value!, quote: testCase.quote!, documentId: document.id, confirmed: true };
      } else if (testCase.action === "accept-candidate") {
        const claimIndex = field.claims.findIndex((claim) => claim.verdict === "rejected");
        action = { action: "accept-candidate", claimIndex, confirmed: true };
      } else if (testCase.action === "unsourced") {
        action = { action: "unsourced", rawValue: testCase.value!, justification: testCase.justification! };
      } else if (testCase.action === "accept-variant") {
        action = { action: "accept-variant" };
      } else {
        action = { action: "accept" };
      }

      const result = decideReviewField({ candidate: detail.candidate, definition, field, documents: detail.documents, action });
      const outcome = !result.ok ? "refused" : result.write.decision === "unsourced" ? "unsourced" : "accepted";
      const ok = outcome === testCase.expect;
      if (!ok) failures += 1;
      const detailText = result.ok ? JSON.stringify(result.write.decidedValue) : `${result.error}${result.detail ? ` (${result.detail})` : ""}`;
      console.log(`${ok ? "✓" : "✗"} [${testCase.pilot}] ${testCase.label} · ${testCase.field} — ${testCase.why} → ${outcome} : ${detailText}`);
    }
    console.log(`\n${CASES.length - failures}/${CASES.length} conformes`);
    if (failures) process.exitCode = 1;
  } finally {
    await sql.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
