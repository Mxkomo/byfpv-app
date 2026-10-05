// Point 4: structured Shopify data. For every Shopify source, read
// /products/<handle>.json (cached), list all variants, and run the existing
// parsers on each variant title to see which variant-axis values can be read
// straight from the structured data, without AI.
//   node --import tsx experiments/densification-extraction/shopify-variants.ts

import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { loadDocument } from "./documents";
import { CATEGORY_FIELDS, sameValue, type EvalCategory } from "../../src/server/spec-quote-verification/fields";
import { parseField } from "../../src/server/spec-quote-verification/verifier";

type Source = { id: string; category: EvalCategory; target: string; url: string; kind: "shopify" | "html" };
type Item = { id: string; expected: Record<string, unknown>; targetVariants?: string[] };

const DIR = import.meta.dirname;

async function main() {
  const sources = (JSON.parse(await readFile(path.join(DIR, "sources.json"), "utf8")) as Source[]).filter(
    (source) => source.kind === "shopify",
  );
  const items = new Map(
    (JSON.parse(await readFile(path.join(DIR, "dataset.json"), "utf8")) as { items: Item[] }).items.map((item) => [
      item.id,
      item,
    ]),
  );
  const report = [];

  for (const source of sources) {
    const doc = await loadDocument(source.url, source.kind);
    const item = items.get(source.id)!;
    const axisFields = CATEGORY_FIELDS[source.category].filter((def) => def.variantAxis);
    const variants = (doc.shopify?.variants ?? []).map((variant) => ({
      title: variant.title,
      sku: variant.sku,
      price: variant.price,
      available: variant.available,
      parsed: Object.fromEntries(
        CATEGORY_FIELDS[source.category]
          .map((def) => [def.name, parseField(source.category, def.name, variant.title)] as const)
          .filter(([, value]) => value !== undefined),
      ),
    }));
    const targets = variants.filter((variant) => item.targetVariants?.includes(variant.title));
    const axisResolution = axisFields.map((def) => {
      const truth = item.expected[def.name] ?? null;
      const fromTargets = targets.map((variant) => variant.parsed[def.name]);
      const resolved =
        targets.length > 0 && fromTargets.every((value) => value !== undefined && sameValue(value, fromTargets[0]))
          ? fromTargets[0]
          : null;

      return {
        field: def.name,
        truth,
        resolvedFromVariantTitle: resolved ?? null,
        outcome:
          resolved === null
            ? truth === null
              ? "correct-null"
              : "not-resolved"
            : sameValue(resolved, truth)
              ? "correct"
              : "WRONG",
      };
    });

    report.push({
      id: source.id,
      url: doc.fetchUrl,
      status: doc.status,
      vendor: doc.shopify?.vendor ?? null,
      optionNames: doc.shopify?.optionNames ?? [],
      descriptionChars: doc.text.length,
      variantCount: variants.length,
      skuCount: variants.filter((variant) => variant.sku).length,
      variants,
      targetVariants: item.targetVariants ?? null,
      axisResolution,
    });
  }

  await writeFile(path.join(DIR, "results", "shopify-variants.json"), JSON.stringify(report, null, 2));

  for (const entry of report) {
    console.log(
      `${entry.id} variants=${entry.variantCount} sku=${entry.skuCount} options=[${entry.optionNames.join(", ")}] desc=${entry.descriptionChars}ch`,
    );
    for (const variant of entry.variants) {
      console.log(`   - ${variant.title} → ${JSON.stringify(variant.parsed)}`);
    }
    for (const axis of entry.axisResolution) {
      console.log(`   ${axis.field}: truth=${JSON.stringify(axis.truth)} fromVariant=${JSON.stringify(axis.resolvedFromVariantTitle)} ${axis.outcome}`);
    }
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
