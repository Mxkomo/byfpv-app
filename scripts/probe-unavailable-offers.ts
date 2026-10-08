// Read-only probe: are offers the daily refresh marked "unavailable" really
// gone from AliExpress? For each listing id (one per line on stdin, "slug | id"),
// three independent signals, nothing is written anywhere:
//   1. the refresh's own call — affiliate product detail, country FR, EUR;
//   2. the same call without ship-to country;
//   3. the public product page (fr.aliexpress.com/item/<id>.html): HTTP status,
//      final URL, and whether the page still carries a product title / price.
// The API answers "no product" for a listing that is not (or no longer)
// promotable in the affiliate programme, so signal 3 tells a removed listing
// from one that is still on sale but not affiliable.
//   node --env-file=.env.local --import tsx scripts/probe-unavailable-offers.ts < list.txt

import { readFileSync } from "node:fs";
import { createAliExpressClient } from "../src/server/aliexpress/aliexpress-client";
import { loadAliExpressConfig } from "../src/server/aliexpress/aliexpress-config";
import { isAliExpressMissingProductError } from "../src/server/aliexpress/aliexpress-errors";

const API_DELAY_MS = 1000;
const PAGE_DELAY_MS = 10_000;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

type ApiSignal = "found" | "missing" | `error: ${string}`;

async function apiSignal(call: () => Promise<{ normalized: { title?: string | null } }>): Promise<{ signal: ApiSignal; title?: string }> {
  try {
    const record = await call();
    return { signal: "found", title: record.normalized.title ?? undefined };
  } catch (error) {
    if (isAliExpressMissingProductError(error)) return { signal: "missing" };
    return { signal: `error: ${error instanceof Error ? error.message : String(error)}` };
  }
}

async function pageSignal(id: string) {
  try {
    const response = await fetch(`https://fr.aliexpress.com/item/${id}.html`, {
      redirect: "follow",
      headers: { "user-agent": "Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0", "accept-language": "fr-FR,fr;q=0.9" },
    });
    const html = await response.text();
    const title = /<title>([^<]*)<\/title>/i.exec(html)?.[1]?.trim() ?? "";
    const ogTitle = /property="og:title"\s+content="([^"]*)"/i.exec(html)?.[1] ?? "";
    const gone = /(?:no longer available|n'est plus disponible|page not found|item_not_found|productNotFound|sorry, this item)/i.test(html);
    const hasPrice = /"(?:formatedActivityPrice|formatedPrice|minActivityAmount|skuActivityAmount|salePrice)"/.test(html);
    return {
      status: response.status,
      finalUrl: response.url.replace(/\?.*$/, ""),
      redirectedAway: !response.url.includes(id),
      title: (ogTitle || title).slice(0, 80),
      gone,
      hasPrice,
      bytes: html.length,
    };
  } catch (error) {
    return { status: 0, finalUrl: "", redirectedAway: false, title: `fetch error: ${error instanceof Error ? error.message : String(error)}`, gone: false, hasPrice: false, bytes: 0 };
  }
}

async function main() {
  const lines = readFileSync(0, "utf8").split("\n").map((line) => line.split("|").map((cell) => cell.trim())).filter((cells) => cells.length >= 2 && /^\d+$/.test(cells[1]!));
  const client = createAliExpressClient({ config: loadAliExpressConfig(process.env) });
  const withPage = !process.argv.includes("--no-page");
  for (const [index, [slug, id]] of lines.entries()) {
    if (index > 0) await sleep(withPage ? PAGE_DELAY_MS : API_DELAY_MS);
    const fr = await apiSignal(() => client.getProductDetailRecord({ productId: id!, targetCurrency: "EUR", shipToCountry: "FR" }));
    await sleep(API_DELAY_MS);
    const anywhere = await apiSignal(() => client.getProductDetailRecord({ productId: id!, targetCurrency: "EUR" }));
    const page = withPage ? await pageSignal(id!) : null;
    console.log(JSON.stringify({ slug, id, apiFr: fr.signal, apiNoCountry: anywhere.signal, apiTitle: fr.title ?? anywhere.title, page }));
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
