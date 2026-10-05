// Dataset-building helper: polite fetch + text dump.
//   node --import tsx experiments/densification-extraction/fetch-cli.ts robots <origin>...
//   node --import tsx experiments/densification-extraction/fetch-cli.ts text <url>
//   node --import tsx experiments/densification-extraction/fetch-cli.ts handles <origin> <regex>
//   node --import tsx experiments/densification-extraction/fetch-cli.ts product <shopify|html> <url>

import { politeFetch, robotsSummary } from "./fetcher";
import { loadDocument } from "./documents";
import { htmlToText, mainContentHtml } from "../../src/server/source-pages/html-text";

const [command, ...args] = process.argv.slice(2);

async function main() {
  if (command === "robots") {
    for (const origin of args) {
      try {
        console.log(origin, JSON.stringify(await robotsSummary(origin)));
      } catch (error) {
        console.log(origin, "ERROR", (error as Error).message);
      }
    }
    return;
  }

  if (command === "text") {
    const response = await politeFetch(args[0]!);
    console.log(`status=${response.status} sha256=${response.sha256}`);
    console.log(htmlToText(mainContentHtml(response.body)));
    return;
  }

  if (command === "product") {
    const doc = await loadDocument(args[1]!, args[0] as "shopify" | "html");
    console.log(`status=${doc.status} chars=${doc.text.length} sha256=${doc.textSha256}`);
    console.log(doc.text);
    for (const variant of doc.shopify?.variants ?? []) {
      console.log(`VARIANT ${variant.title} | sku=${variant.sku} | ${variant.price}`);
    }
    return;
  }

  if (command === "handles") {
    // Shopify inventory, used only to find the handles of the targets.
    const [origin, pattern] = args;
    const regex = new RegExp(pattern!, "i");

    for (let page = 1; page <= 20; page += 1) {
      const response = await politeFetch(`${origin}/products.json?limit=250&page=${page}`);
      if (response.status !== 200) {
        console.log(`status ${response.status}`);
        return;
      }
      const products = (JSON.parse(response.body) as { products: Array<{ handle: string; title: string }> }).products;
      for (const product of products) {
        if (regex.test(product.title) || regex.test(product.handle)) {
          console.log(`${product.handle}\t${product.title}`);
        }
      }
      if (products.length < 250) return;
    }
    return;
  }

  throw new Error(`unknown command ${command}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
