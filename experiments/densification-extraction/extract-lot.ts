// Model extraction for a REAL lot (lots/<lot>.json, built by
// discover-antennas.ts): downloads each page with the polite fetcher and runs
// the extraction prompt once per source. Outputs are cached in
// results/raw/<model>@<raw-tag>/<id>.r1.json like run-eval's, so re-running
// never calls the model twice. No ground truth: this is not an evaluation.
//
//   node --import tsx experiments/densification-extraction/extract-lot.ts --lot antennes-mmcx-2026-10 [--raw-tag extract-v3] [--concurrency 4]

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { loadDocument, type SourceDocument } from "./documents";
import { PROMPT_VERSION, runExtraction, type ExtractionRun } from "./extract";
import type { LotSource } from "./discover-antennas";

const DIR = import.meta.dirname;

function arg(name: string, fallback: string | null = null) {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1]! : fallback;
}

async function main() {
  const lot = arg("lot");
  const rawTag = arg("raw-tag", PROMPT_VERSION)!;
  const concurrency = Number(arg("concurrency", "4"));
  if (!lot) throw new Error("--lot is required");
  if (rawTag !== PROMPT_VERSION) throw new Error(`--raw-tag ${rawTag} ≠ prompt ${PROMPT_VERSION}: outputs would be cached under the wrong prompt`);
  const sources = JSON.parse(await readFile(path.join(DIR, "lots", `${lot}.json`), "utf8")) as LotSource[];
  const rawDir = path.join(DIR, "results", "raw", `opus@${rawTag}`);
  await mkdir(rawDir, { recursive: true });

  // Pages first, one host at a time is enforced by the fetcher's delay.
  const docs = new Map<string, SourceDocument>();
  for (const source of sources) docs.set(source.id, await loadDocument(source.url, source.kind));

  let next = 0;
  let cost = 0;
  let calls = 0;
  const failures: string[] = [];
  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      while (next < sources.length) {
        const source = sources[next++]!;
        const file = path.join(rawDir, `${source.id}.r1.json`);
        try {
          JSON.parse(await readFile(file, "utf8"));
          continue;
        } catch {
          // not cached yet
        }
        const doc = docs.get(source.id)!;
        const result: ExtractionRun = await runExtraction({ model: "opus", category: source.category, target: source.target, doc });
        await writeFile(file, JSON.stringify(result, null, 2));
        calls += 1;
        cost += result.costUsd ?? 0;
        if (result.error) failures.push(`${source.id}: ${result.error.slice(0, 120)}`);
        console.error(`[opus] ${source.id} ${result.error ? "ERROR" : "ok"} ${doc.text.length} car. $${result.costUsd}`);
      }
    }),
  );
  console.log(`${sources.length} sources, ${calls} appels, ${cost.toFixed(3)} $, ${failures.length} erreur(s)`);
  for (const failure of failures) console.log(`  ✗ ${failure}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
