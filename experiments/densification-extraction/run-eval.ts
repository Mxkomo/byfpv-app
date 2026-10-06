// Runs the evaluation: rules-only baseline, then AI extraction + verifier
// for each model, scored against dataset.json.
//   node --import tsx experiments/densification-extraction/run-eval.ts [--models sonnet,opus] [--runs 1] [--concurrency 4]
//     [--parsers quote] [--categories video-antenna] [--raw-tag extract-v3]
// Model outputs are cached in results/raw/<model>/ (results/raw/<model>@<tag>/
// with --raw-tag, so that a new prompt never re-reads older outputs), so
// re-running only re-scores.

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { loadDocument, type SourceDocument } from "./documents";
import { fieldProposal, runExtraction, type ExtractionRun } from "./extract";
import { COMPATIBILITY_FIELDS, consolidateField, publishable, type FieldStatus } from "./consolidation";
import { CATEGORY_FIELDS, sameValue, type EvalCategory } from "../../src/server/spec-quote-verification/fields";
import { normalizeQuote } from "../../src/server/spec-quote-parsing/spec-quote-parsers";
import type { GuardReason, TargetIdentity } from "../../src/server/spec-quote-verification/attribution-guards";
import { parseField, selectParsers, verifyClaim, type ParserSet, type RejectReason } from "../../src/server/spec-quote-verification/verifier";

type Source = {
  id: string;
  slug: string;
  category: EvalCategory;
  target: string;
  url: string;
  kind: "shopify" | "html";
  identity: TargetIdentity;
  // "original" (33), "ext69" (first held-out set, now in-sample), "heldOut2".
  evalSet: "original" | "ext69" | "heldOut2";
};
type Item = { id: string; expected: Record<string, unknown>; targetVariants?: string[]; notes?: string };

const DIR = import.meta.dirname;
const RESULTS = path.join(DIR, "results");

function arg(name: string, fallback: string) {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1]! : fallback;
}

type Outcome = "correct" | "correct-null" | "missed" | "wrong-value" | "unsupported";

function outcome(value: unknown, truth: unknown): Outcome {
  const hasValue = value !== null && value !== undefined;
  const hasTruth = truth !== null && truth !== undefined;
  // {"oneOf": [...]}: the page writes the same fact two ways.
  const accepted =
    hasTruth && typeof truth === "object" && "oneOf" in (truth as object)
      ? (truth as { oneOf: unknown[] }).oneOf
      : [truth];

  if (hasValue && hasTruth) return accepted.some((candidate) => sameValue(value, candidate)) ? "correct" : "wrong-value";
  if (hasValue) return "unsupported";
  return hasTruth ? "missed" : "correct-null";
}

type FieldResult = {
  id: string;
  category: EvalCategory;
  field: string;
  truth: unknown;
  proposed: unknown;
  quote: string | null;
  quoteLine: string | null;
  base: { value: unknown; reason: RejectReason | GuardReason | null; outcome: Outcome };
  strict: { value: unknown; reason: RejectReason | GuardReason | null; outcome: Outcome };
  guarded: { value: unknown; reason: RejectReason | GuardReason | null; outcome: Outcome };
  rawOutcome: Outcome;
};

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>) {
  const results: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: limit }, async () => {
      while (next < items.length) {
        const index = next++;
        results[index] = await fn(items[index]!);
      }
    }),
  );
  return results;
}

let rawTag = "";

async function cachedRun(model: "sonnet" | "opus", run: number, source: Source, doc: SourceDocument) {
  const file = path.join(RESULTS, "raw", rawTag ? `${model}@${rawTag}` : model, `${source.id}.r${run}.json`);
  try {
    return JSON.parse(await readFile(file, "utf8")) as ExtractionRun;
  } catch {
    const result = await runExtraction({ model, category: source.category, target: source.target, doc });
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, JSON.stringify(result, null, 2));
    console.error(
      `[${model} r${run}] ${source.id} ${result.error ? `ERROR ${result.error.slice(0, 120)}` : "ok"} ${result.durationMs}ms $${result.costUsd}`,
    );
    return result;
  }
}

function scoreRun(source: Source, item: Item, doc: SourceDocument, run: ExtractionRun): FieldResult[] {
  const output = run.output;

  // A field whose truth was never written for this source is not scored
  // (antenna frequencyRangeMhz: truth written for the pilot sources only).
  return CATEGORY_FIELDS[source.category].filter((def) => def.name in item.expected).map((def) => {
    const truth = item.expected[def.name] ?? null;
    const proposal = output?.targetFound === false ? null : fieldProposal(output, def.name);
    const claim = { field: def.name, value: proposal?.value ?? null, quote: proposal?.quote ?? null };
    const verdict = (strict: boolean, guarded = false) => {
      const result = verifyClaim({
        category: source.category,
        claim,
        doc,
        targetVariant: output?.targetVariant ?? null,
        strict,
        identity: guarded ? source.identity : undefined,
      });
      const value = result.accepted ? result.value : null;
      return { value, reason: result.accepted ? null : result.reason, outcome: outcome(value, truth) };
    };

    return {
      id: source.id,
      category: source.category,
      field: def.name,
      truth,
      proposed: claim.value,
      quote: claim.quote,
      quoteLine: claim.quote
        ? (doc.text.split("\n").find((line) => normalizeQuote(line).includes(normalizeQuote(claim.quote!.split("\n")[0]!))) ?? null)
        : null,
      base: verdict(false),
      strict: verdict(true),
      guarded: verdict(true, true),
      rawOutcome: outcome(claim.value, truth),
    };
  });
}

function tally(results: Array<{ outcome: Outcome }>) {
  const counts: Record<Outcome, number> = { correct: 0, "correct-null": 0, missed: 0, "wrong-value": 0, unsupported: 0 };
  for (const result of results) counts[result.outcome] += 1;
  const withTruth = counts.correct + counts.missed + counts["wrong-value"];
  return {
    ...counts,
    falseAccepted: counts["wrong-value"] + counts.unsupported,
    fieldsWithTruth: withTruth,
    recall: withTruth ? counts.correct / withTruth : 0,
  };
}

function consolidate(sources: Source[], fieldResults: FieldResult[]) {
  const bySlug = new Map<string, Source[]>();
  for (const source of sources) bySlug.set(source.slug, [...(bySlug.get(source.slug) ?? []), source]);
  const statuses: Record<FieldStatus, number> = { "proved-manufacturer": 0, "proved-2-sources": 0, "proved-1": 0, conflict: 0, missing: 0 };
  const policies = { "manufacturer-or-2": { published: 0, correct: 0, wrong: [] as unknown[] }, "two-sources": { published: 0, correct: 0, wrong: [] as unknown[] } };
  const componentsFullyPublishable = { "manufacturer-or-2": 0, "two-sources": 0 };
  let fieldsWithTruth = 0;

  for (const [slug, group] of bySlug) {
    const category = group[0]!.category;
    const full = { "manufacturer-or-2": true, "two-sources": true };
    for (const field of COMPATIBILITY_FIELDS[category]) {
      const results = group.flatMap((source) => fieldResults.filter((result) => result.id === source.id && result.field === field));
      if (results.length === 0) continue;
      const truth = results.map((result) => result.truth).find((value) => value !== null && value !== undefined) ?? null;
      if (truth !== null) fieldsWithTruth += 1;
      const { status, value } = consolidateField(
        group.map((source, index) => ({
          sourceId: source.id,
          url: source.url,
          brand: source.identity.brand,
          value: results[index]!.guarded.value,
          quoteLine: results[index]!.quoteLine,
        })),
      );
      statuses[status] += 1;
      for (const policy of ["manufacturer-or-2", "two-sources"] as const) {
        if (!publishable(status, policy)) {
          full[policy] = false;
          continue;
        }
        policies[policy].published += 1;
        const accepted =
          truth !== null && typeof truth === "object" && "oneOf" in (truth as object) ? (truth as { oneOf: unknown[] }).oneOf : [truth];
        if (truth !== null && accepted.some((candidate) => sameValue(candidate, value))) policies[policy].correct += 1;
        else policies[policy].wrong.push({ slug, field, value, truth });
      }
    }
    for (const policy of ["manufacturer-or-2", "two-sources"] as const) {
      if (full[policy] && COMPATIBILITY_FIELDS[category].length > 0) componentsFullyPublishable[policy] += 1;
    }
  }

  return {
    components: bySlug.size,
    componentsWithCompatibilityFields: [...bySlug.values()].filter((group) => COMPATIBILITY_FIELDS[group[0]!.category].length > 0).length,
    multiSourceComponents: [...bySlug.values()].filter((group) => group.length > 1).length,
    compatibilityFieldsWithTruth: fieldsWithTruth,
    statuses,
    policies,
    componentsFullyPublishable,
  };
}

async function main() {
  const models = arg("models", "sonnet,opus").split(",") as Array<"sonnet" | "opus">;
  const runs = Number(arg("runs", "1"));
  const concurrency = Number(arg("concurrency", "4"));
  const parsers = arg("parsers", "legacy") as ParserSet;
  const categories = arg("categories", "").split(",").filter(Boolean);
  rawTag = arg("raw-tag", "");
  selectParsers(parsers);
  const sources = (JSON.parse(await readFile(path.join(DIR, "sources.json"), "utf8")) as Source[]).filter(
    (source) => categories.length === 0 || categories.includes(source.category),
  );
  const dataset = JSON.parse(await readFile(path.join(DIR, "dataset.json"), "utf8")) as { items: Item[] };
  const items = new Map(dataset.items.map((item) => [item.id, item]));
  const docs = new Map<string, SourceDocument>();

  for (const source of sources) {
    docs.set(source.id, await loadDocument(source.url, source.kind));
  }

  // Baseline: existing rules on the whole text, no AI, no verifier.
  const baseline = sources.flatMap((source) =>
    CATEGORY_FIELDS[source.category].filter((def) => def.name in items.get(source.id)!.expected).map((def) => {
      const truth = items.get(source.id)!.expected[def.name] ?? null;
      const value = parseField(source.category, def.name, docs.get(source.id)!.text) ?? null;
      return { id: source.id, field: def.name, truth, value, outcome: outcome(value, truth) };
    }),
  );

  const summary: Record<string, unknown> = {
    generatedAt: new Date().toISOString(),
    parsers,
    sources: sources.length,
    components: new Set(sources.map((source) => source.slug)).size,
    fields: baseline.length,
    documents: sources.map((source) => {
      const doc = docs.get(source.id)!;
      return { id: source.id, url: doc.fetchUrl, status: doc.status, chars: doc.text.length, textSha256: doc.textSha256, fetchedAt: doc.fetchedAt };
    }),
    baseline: { ...tally(baseline), falseAccepts: baseline.filter((r) => r.outcome === "wrong-value" || r.outcome === "unsupported") },
    models: {},
  };

  for (const model of models) {
    for (let run = 1; run <= runs; run += 1) {
      const extractions = await mapLimit(sources, concurrency, async (source) => ({
        source,
        run: await cachedRun(model, run, source, docs.get(source.id)!),
      }));
      const fieldResults = extractions.flatMap(({ source, run: extraction }) =>
        scoreRun(source, items.get(source.id)!, docs.get(source.id)!, extraction),
      );
      const variantChoices = extractions
        .filter(({ source }) => items.get(source.id)!.targetVariants !== undefined)
        .map(({ source, run: extraction }) => {
          const expected = items.get(source.id)!.targetVariants!;
          const chosen = extraction.output?.targetVariant ?? null;
          return {
            id: source.id,
            chosen,
            expected,
            ok: expected.length === 0 ? chosen === null : expected.includes(chosen ?? ""),
          };
        });
      const ok = extractions.filter(({ run: extraction }) => extraction.costUsd !== null);
      const sum = (pick: (run: ExtractionRun) => number) =>
        ok.reduce((total, { run: extraction }) => total + pick(extraction), 0);
      const reasons = (mode: "base" | "strict" | "guarded") => {
        const counts: Record<string, number> = {};
        for (const result of fieldResults) {
          if (result[mode].outcome !== "missed") continue;
          const key = result.proposed === null ? "model-null" : (result[mode].reason ?? "?");
          counts[key] = (counts[key] ?? 0) + 1;
        }
        return counts;
      };

      (summary.models as Record<string, unknown>)[`${model}.r${run}`] = {
        resolvedModels: [...new Set(extractions.map(({ run: extraction }) => extraction.resolvedModel))],
        errors: extractions.filter(({ run: extraction }) => extraction.error).map(({ source, run: extraction }) => ({ id: source.id, error: extraction.error })),
        raw: tally(fieldResults.map((result) => ({ outcome: result.rawOutcome }))),
        base: tally(fieldResults.map((result) => result.base)),
        strict: tally(fieldResults.map((result) => result.strict)),
        guarded: tally(fieldResults.map((result) => result.guarded)),
        consolidation: {
          all: consolidate(sources, fieldResults),
          ...Object.fromEntries(
            (["original", "ext69", "heldOut2"] as const).map((set) => [
              set,
              consolidate(sources.filter((source) => source.evalSet === set), fieldResults),
            ]),
          ),
        },
        bySubset: Object.fromEntries(
          (["original", "ext69", "heldOut2"] as const).map((subset) => {
            const ids = new Set(sources.filter((source) => source.evalSet === subset).map((source) => source.id));
            const subsetResults = fieldResults.filter((result) => ids.has(result.id));
            return [
              subset,
              {
                sources: ids.size,
                raw: tally(subsetResults.map((result) => ({ outcome: result.rawOutcome }))),
                strict: tally(subsetResults.map((result) => result.strict)),
                guarded: tally(subsetResults.map((result) => result.guarded)),
              },
            ];
          }),
        ),
        missReasons: { base: reasons("base"), strict: reasons("strict"), guarded: reasons("guarded") },
        rawWrongCaught: fieldResults.filter(
          (result) => (result.rawOutcome === "wrong-value" || result.rawOutcome === "unsupported") && result.strict.value === null,
        ).length,
        falseAccepts: {
          base: fieldResults.filter((result) => result.base.outcome === "wrong-value" || result.base.outcome === "unsupported"),
          strict: fieldResults.filter((result) => result.strict.outcome === "wrong-value" || result.strict.outcome === "unsupported"),
          guarded: fieldResults.filter((result) => result.guarded.outcome === "wrong-value" || result.guarded.outcome === "unsupported"),
        },
        rawWrong: fieldResults.filter((result) => result.rawOutcome === "wrong-value" || result.rawOutcome === "unsupported"),
        variantChoices,
        cost: {
          calls: ok.length,
          totalUsd: sum((extraction) => extraction.costUsd ?? 0),
          perSourceUsd: sum((extraction) => extraction.costUsd ?? 0) / Math.max(1, ok.length),
          avgDurationMs: sum((extraction) => extraction.durationMs) / Math.max(1, ok.length),
          maxDurationMs: Math.max(...ok.map(({ run: extraction }) => extraction.durationMs)),
          avgInputTokens: sum((extraction) => extraction.usage?.inputTokens ?? 0) / Math.max(1, ok.length),
          avgOutputTokens: sum((extraction) => extraction.usage?.outputTokens ?? 0) / Math.max(1, ok.length),
          avgThinkingTokens: sum((extraction) => extraction.usage?.thinkingTokens ?? 0) / Math.max(1, ok.length),
        },
        fields: fieldResults,
      };
    }
  }

  await mkdir(RESULTS, { recursive: true });
  await writeFile(
    path.join(
      RESULTS,
      `${parsers === "legacy" ? "summary" : `summary-${parsers}`}${rawTag ? `-${rawTag}` : ""}${categories.length ? `-${categories.join("+")}` : ""}.json`,
    ),
    JSON.stringify(summary, null, 2),
  );

  const b = summary.baseline as ReturnType<typeof tally>;
  console.log(`baseline rules-only: correct=${b.correct}/${b.fieldsWithTruth} recall=${b.recall.toFixed(2)} falseAccepted=${b.falseAccepted} correctNull=${b["correct-null"]}`);
  type PrintedSummary = {
    raw: ReturnType<typeof tally>;
    base: ReturnType<typeof tally>;
    strict: ReturnType<typeof tally>;
    guarded: ReturnType<typeof tally>;
    cost: { totalUsd: number; perSourceUsd: number; avgDurationMs: number; maxDurationMs: number; avgInputTokens: number; avgOutputTokens: number; avgThinkingTokens: number };
    errors: unknown[];
    variantChoices: Array<{ ok: boolean }>;
    missReasons: { strict: Record<string, number>; guarded: Record<string, number> };
  };
  for (const [key, value] of Object.entries(summary.models as Record<string, PrintedSummary>)) {
    for (const mode of ["raw", "base", "strict", "guarded"] as const) {
      const t = value[mode];
      console.log(`${key} ${mode.padEnd(6)} correct=${t.correct}/${t.fieldsWithTruth} recall=${t.recall.toFixed(2)} falseAccepted=${t.falseAccepted} (wrong=${t["wrong-value"]} unsupported=${t.unsupported}) correctNull=${t["correct-null"]}`);
    }
    console.log(`${key} cost total=$${value.cost.totalUsd.toFixed(3)} per-source=$${value.cost.perSourceUsd.toFixed(4)} avg=${(value.cost.avgDurationMs / 1000).toFixed(1)}s max=${(value.cost.maxDurationMs / 1000).toFixed(1)}s in=${value.cost.avgInputTokens.toFixed(0)} out=${value.cost.avgOutputTokens.toFixed(0)} think=${value.cost.avgThinkingTokens.toFixed(0)} errors=${value.errors.length}`);
    for (const [subset, data] of Object.entries(
      (value as unknown as { bySubset: Record<string, { sources: number; raw: ReturnType<typeof tally>; guarded: ReturnType<typeof tally> }> }).bySubset,
    )) {
      console.log(
        `${key} [${subset} ${data.sources} sources] raw ${data.raw.correct}/${data.raw.fieldsWithTruth} wrongProposed=${data.raw.falseAccepted} | guarded ${data.guarded.correct}/${data.guarded.fieldsWithTruth} recall=${data.guarded.recall.toFixed(2)} falseAccepted=${data.guarded.falseAccepted} correctNull=${data.guarded["correct-null"]}`,
      );
    }
    const fields = (value as unknown as { fields: FieldResult[] }).fields;
    for (const field of [...new Set(fields.map((result) => result.field))]) {
      const t = tally(fields.filter((result) => result.field === field).map((result) => result.guarded));
      const precision = t.correct + t.falseAccepted ? t.correct / (t.correct + t.falseAccepted) : 0;
      console.log(
        `${key} field ${field.padEnd(18)} guarded correct=${t.correct}/${t.fieldsWithTruth} precision=${precision.toFixed(2)} recall=${t.recall.toFixed(2)} falseAccepted=${t.falseAccepted} correctNull=${t["correct-null"]}`,
      );
    }
    console.log(`${key} variants ok=${value.variantChoices.filter((choice) => choice.ok).length}/${value.variantChoices.length}; misses strict ${JSON.stringify(value.missReasons.strict)} guarded ${JSON.stringify(value.missReasons.guarded)}`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
