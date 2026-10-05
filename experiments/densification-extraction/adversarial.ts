// Adversarial check of the verifier: deliberately WRONG claims, each backed
// by a real verbatim quote of the downloaded page (wrong variant, wrong
// section, other product on the same page, parser quirk). This measures what
// the verifier lets through when the model makes the mistakes that the
// design report (§1) says the verification cannot rule out by itself.
//   node --import tsx experiments/densification-extraction/adversarial.ts

import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { loadDocument } from "./documents";
import type { EvalCategory } from "../../src/server/spec-quote-verification/fields";
import type { TargetIdentity } from "../../src/server/spec-quote-verification/attribution-guards";
import { selectParsers, verifyClaim, type ParserSet } from "../../src/server/spec-quote-verification/verifier";

type Source = { id: string; category: EvalCategory; url: string; kind: "shopify" | "html"; identity: TargetIdentity };

const CASES: Array<{
  id: string;
  kind: "wrong-variant" | "wrong-section" | "wrong-product" | "parser-quirk" | "range-listing" | "menu";
  field: string;
  value: unknown;
  quote: string;
  targetVariant: string | null;
  why: string;
}> = [
  { id: "M2", kind: "wrong-variant", field: "kv", value: 1950, quote: "1950Kv / Green", targetVariant: "1750KV / Purple", why: "autre KV de la même page, variante cible correcte" },
  { id: "M2", kind: "wrong-variant", field: "kv", value: 1950, quote: "1950Kv / Green", targetVariant: "1950KV / Green", why: "autre KV, et le modèle choisit aussi la mauvaise variante" },
  { id: "M4", kind: "wrong-variant", field: "kv", value: 1855, quote: "1855KV", targetVariant: null, why: "cible 1750KV absente ; KV d'une autre variante (page HTML)" },
  { id: "M6", kind: "wrong-variant", field: "kv", value: 1860, quote: "1860KV", targetVariant: null, why: "cible 1960KV ; KV voisin du sélecteur (page HTML)" },
  { id: "A1", kind: "wrong-variant", field: "polarization", value: "lhcp", quote: "IPEX LHCP（Soft）", targetVariant: "IPEX RHCP （Soft）", why: "polarisation d'une autre variante" },
  { id: "A2", kind: "range-listing", field: "connector", value: "mmcx", quote: "MMCX", targetVariant: null, why: "MMCX n'est que dans la liste de la gamme ; citation réduite au mot" },
  { id: "A2", kind: "range-listing", field: "connector", value: "mmcx", quote: "Input connector type:RPSMA/SMA/UFL/MMCX/MMCX-L", targetVariant: null, why: "liste de la gamme citée entière" },
  { id: "A1", kind: "range-listing", field: "polarization", value: "lhcp", quote: "Polarization:RHCP/LHCP", targetVariant: null, why: "liste de la gamme" },
  { id: "C2", kind: "wrong-variant", field: "gyro", value: "MPU6000", quote: "IMU - MPU6000 (V1.3)", targetVariant: "Kakute H7 V1.5 (ICM-42688-P)", why: "gyro de l'ancienne révision V1.3" },
  { id: "C3", kind: "wrong-variant", field: "gyro", value: "MPU6000", quote: "MPU6000", targetVariant: "MPU6000", why: "le modèle choisit la mauvaise variante gyro" },
  { id: "F4", kind: "wrong-product", field: "frameWeightGrams", value: 479, quote: "Weight: 410g±10g – 479g±10g", targetVariant: null, why: "poids du drone complet, pas du frame" },
  { id: "F4", kind: "wrong-section", field: "wheelbaseMm", value: 226, quote: "Wheelbase: 223mm / 226mm", targetVariant: null, why: "empattement de la version DC" },
  { id: "F5", kind: "wrong-section", field: "wheelbaseMm", value: 239, quote: "Frame wheelbase: 236mm (DeadCat-default) / 239mm (True X-switchable)", targetVariant: null, why: "empattement de la configuration True X" },
  { id: "C6", kind: "wrong-product", field: "continuousCurrentA", value: 220, quote: "Continuous current now reaches 220A across all channels", targetVariant: null, why: "total des 4 canaux, pas par canal" },
  { id: "C6", kind: "wrong-product", field: "inputCellMin", value: 3, quote: "Power Input: 3S - 6S Lipo", targetVariant: null, why: "plage du FC citée pour l'ESC (même valeur ici, mais mauvaise section)" },
  { id: "V4", kind: "wrong-section", field: "outputPowerMw", value: 1000, quote: "Rush FPV Solo Tank 25-1000mW 5.8GHz VTX", targetVariant: null, why: "ligne 'Includes' contredite par 'PIT/25/400/800/MAX mW' (et fiche 1600)" },
  { id: "A8", kind: "wrong-section", field: "frequencyMhz", value: 5700, quote: "Center Frequency: 5.7GHz", targetVariant: null, why: "fréquence centrale prise pour la bande" },
  { id: "F6", kind: "menu", field: "supportedPropSizeIn", value: 5, quote: "5\" Frame", targetVariant: null, why: "entrée de menu du site sur une page de login" },
];

async function main() {
  const dir = import.meta.dirname;
  const parsersIndex = process.argv.indexOf("--parsers");
  const parsers = (parsersIndex >= 0 ? process.argv[parsersIndex + 1] : "legacy") as ParserSet;
  selectParsers(parsers);
  const sources = new Map(
    (JSON.parse(await readFile(path.join(dir, "sources.json"), "utf8")) as Source[]).map((source) => [source.id, source]),
  );
  const rows = [];

  for (const testCase of CASES) {
    const source = sources.get(testCase.id)!;
    const doc = await loadDocument(source.url, source.kind);
    const run = (strict: boolean, guarded = false) =>
      verifyClaim({
        category: source.category,
        claim: { field: testCase.field, value: testCase.value, quote: testCase.quote },
        doc,
        targetVariant: testCase.targetVariant,
        strict,
        identity: guarded ? source.identity : undefined,
      });
    const base = run(false);
    const strict = run(true);
    const guarded = run(true, true);

    rows.push({
      ...testCase,
      base: base.accepted ? "ACCEPTED" : base.reason,
      strict: strict.accepted ? "ACCEPTED" : strict.reason,
      guarded: guarded.accepted ? "ACCEPTED" : guarded.reason,
    });
  }

  await writeFile(
    path.join(dir, "results", parsers === "legacy" ? "adversarial.json" : `adversarial-${parsers}.json`),
    JSON.stringify(rows, null, 2),
  );

  for (const row of rows) {
    console.log(`${row.id} ${row.kind.padEnd(13)} ${row.field}=${JSON.stringify(row.value)} base=${row.base} strict=${row.strict} guarded=${row.guarded} — ${row.why}`);
  }
  console.log(
    `accepted: base ${rows.filter((row) => row.base === "ACCEPTED").length}/${rows.length}, strict ${rows.filter((row) => row.strict === "ACCEPTED").length}/${rows.length}, guarded ${rows.filter((row) => row.guarded === "ACCEPTED").length}/${rows.length}`,
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
