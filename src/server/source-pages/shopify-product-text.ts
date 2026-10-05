// Text of a Shopify product page read from /products/<handle>.json: title +
// body_html + option lines. Only the product's own body_html goes into the
// text, never the storefront chrome (menus, "related products"). Shared by
// the densification collector and the review tool's "add a source by URL".

import { htmlToText } from "./html-text";

export const MAX_SOURCE_TEXT_CHARS = 60_000;

export type ShopifyProductJson = {
  product: {
    title: string;
    body_html: string | null;
    vendor: string | null;
    options: Array<{ name: string; values?: string[] }>;
    variants: Array<{
      id: number;
      title: string;
      option1: string | null;
      option2: string | null;
      option3: string | null;
      sku: string | null;
      price: string;
      available?: boolean;
    }>;
  };
};

// Product pages only: /products/<handle> (optionally under a collection).
export function isShopifyProductUrl(url: string) {
  return /\/products\/[^/]+\/?$/.test(new URL(url).pathname);
}

export function shopifyJsonUrl(url: string) {
  const parsed = new URL(url);
  parsed.search = "";
  return `${parsed.origin}${parsed.pathname.replace(/\/$/, "")}.json`;
}

function uniqueOptionValues(product: ShopifyProductJson["product"], name: string) {
  const index = product.options.findIndex((option) => option.name === name);
  const key = (["option1", "option2", "option3"] as const)[index];

  return key
    ? [...new Set(product.variants.map((variant) => variant[key]).filter(Boolean) as string[])]
    : [];
}

export function shopifyProductText(product: ShopifyProductJson["product"]) {
  const optionLines = product.options
    .filter((option) => option.name !== "Title")
    .map(
      (option) =>
        `Option ${option.name}: ${(option.values ?? uniqueOptionValues(product, option.name)).join(" | ")}`,
    );

  return [product.title, htmlToText(product.body_html ?? ""), ...optionLines]
    .join("\n")
    .slice(0, MAX_SOURCE_TEXT_CHARS);
}
