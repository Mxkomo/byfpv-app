// Fetches every source of sources.json (politely, cached) and writes the
// extracted texts to .cache/docs/<id>.txt for the ground-truth review.
//   node --import tsx experiments/densification-extraction/collect.ts [sources.json]

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { loadDocument } from "./documents";

type Source = { id: string; url: string; kind: "shopify" | "html" };

async function main() {
  const sources = JSON.parse(
    await readFile(process.argv[2] ?? path.join(import.meta.dirname, "sources.json"), "utf8"),
  ) as Source[];
  const outDir = path.join(import.meta.dirname, ".cache", "docs");
  await mkdir(outDir, { recursive: true });

  // Group by host so that different hosts are fetched concurrently while each
  // host keeps its own 10 s spacing.
  const byHost = new Map<string, Source[]>();
  for (const source of sources) {
    const host = new URL(source.url).host;
    byHost.set(host, [...(byHost.get(host) ?? []), source]);
  }

  await Promise.all(
    [...byHost.values()].map(async (group) => {
      for (const source of group) {
        try {
          const doc = await loadDocument(source.url, source.kind);
          const variants = doc.shopify
            ? `\n\n=== SHOPIFY VARIANTS ===\n${doc.shopify.variants.map((v) => `${v.id} | ${v.title} | sku=${v.sku} | ${v.price}`).join("\n")}`
            : "";
          await writeFile(
            path.join(outDir, `${source.id}.txt`),
            `status=${doc.status} chars=${doc.text.length} sha256=${doc.textSha256}\n${doc.text}${variants}`,
          );
          console.log(`${source.id} status=${doc.status} chars=${doc.text.length}`);
        } catch (error) {
          console.log(`${source.id} ERROR ${(error as Error).message}`);
        }
      }
    }),
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
