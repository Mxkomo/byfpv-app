// Turns a fetched page into the text the model reads and the verifier checks.
//
// Shopify: /products/<handle>.json gives title + body_html + structured
// variants. Only the product's own body_html goes into the text, never the
// storefront chrome (menus, "related products"), so the scope check of the
// design report (§3.3 "portée") holds by construction.
// HTML: main content of the page, without nav/header/footer/aside.

import { createHash } from "node:crypto";
import { politeFetch } from "./fetcher";
import { htmlToText, mainContentHtml } from "../../src/server/source-pages/html-text";
import {
  MAX_SOURCE_TEXT_CHARS,
  shopifyJsonUrl,
  shopifyProductText,
  type ShopifyProductJson,
} from "../../src/server/source-pages/shopify-product-text";

export type ShopifyVariant = {
  id: number;
  title: string;
  options: string[];
  sku: string | null;
  price: string;
  available: boolean | null;
};

export type SourceDocument = {
  url: string;
  fetchUrl: string;
  kind: "shopify" | "html";
  status: number;
  title: string;
  text: string;
  textSha256: string;
  fetchedAt: string;
  shopify?: {
    vendor: string | null;
    optionNames: string[];
    variants: ShopifyVariant[];
  };
};

function sha256(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

export async function loadDocument(
  url: string,
  kind: "shopify" | "html",
): Promise<SourceDocument> {
  if (kind === "shopify") {
    const fetchUrl = shopifyJsonUrl(url);
    const response = await politeFetch(fetchUrl);

    if (response.status !== 200) {
      return emptyDocument(url, fetchUrl, kind, response.status, response.fetchedAt);
    }

    const { product } = JSON.parse(response.body) as ShopifyProductJson;
    const variants: ShopifyVariant[] = product.variants.map((variant) => ({
      id: variant.id,
      title: variant.title,
      options: [variant.option1, variant.option2, variant.option3].filter(
        (value): value is string => Boolean(value),
      ),
      sku: variant.sku || null,
      price: variant.price,
      available: variant.available ?? null,
    }));
    const text = shopifyProductText(product);

    return {
      url,
      fetchUrl,
      kind,
      status: response.status,
      title: product.title,
      text,
      textSha256: sha256(text),
      fetchedAt: response.fetchedAt,
      shopify: {
        vendor: product.vendor,
        optionNames: product.options.map((option) => option.name),
        variants,
      },
    };
  }

  const response = await politeFetch(url);

  if (response.status !== 200) {
    return emptyDocument(url, url, kind, response.status, response.fetchedAt);
  }

  const title = htmlToText(/<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(response.body)?.[1] ?? "");
  const text = htmlToText(mainContentHtml(response.body)).slice(0, MAX_SOURCE_TEXT_CHARS);

  return {
    url,
    fetchUrl: url,
    kind,
    status: response.status,
    title,
    text,
    textSha256: sha256(text),
    fetchedAt: response.fetchedAt,
  };
}

function emptyDocument(
  url: string,
  fetchUrl: string,
  kind: "shopify" | "html",
  status: number,
  fetchedAt: string,
): SourceDocument {
  return { url, fetchUrl, kind, status, title: "", text: "", textSha256: sha256(""), fetchedAt };
}
