// Live, polite download of ONE source page for the review tool ("add a source
// by URL"). Same rules as the densification collector
// (experiments/densification-extraction/fetcher.ts), without its disk cache:
//
// - robots.txt of the origin is read first and honoured (User-agent: *,
//   Allow/Disallow, Crawl-delay; 5xx = everything disallowed);
// - at least MIN_DELAY_S between two requests to the same host (more if
//   Crawl-delay asks for it), robots.txt included;
// - identifiable User-Agent;
// - a host that answers 403/429 is not contacted again by this process.
//
// Text: same extraction as the collector. A Shopify product URL is read from
// /products/<handle>.json (title + body_html + options); anything else is the
// main content of the HTML page.

import { createHash } from "node:crypto";
import { decodeBody } from "./decode-body";
import { htmlToText, mainContentHtml } from "./html-text";
import { isAllowedByRobots, parseRobots, type RobotsRules } from "./robots";
import { sourceDomainExclusion } from "./source-domain-policy";
import {
  isShopifyProductUrl,
  MAX_SOURCE_TEXT_CHARS,
  shopifyJsonUrl,
  shopifyProductText,
  type ShopifyProductJson,
} from "./shopify-product-text";

export const SOURCE_PAGE_USER_AGENT = "ByFPVBot/0.1 (review tool; +https://www.byfpv.com)";
const MIN_DELAY_S = 10;
const ROBOTS_TTL_MS = 60 * 60 * 1000;
const TIMEOUT_MS = 20_000;
// Source pages are public web pages: never the machine or its network.
const PRIVATE_HOST = /^(?:localhost|.*\.local|127\.|10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.|169\.254\.|0\.|\[?::1\]?$|\[?f[cd][0-9a-f]{2}:)/i;

export type FetchedSourcePage = Readonly<{
  url: string;
  fetchUrl: string;
  kind: "shopify" | "html";
  httpStatus: number;
  text: string;
  textSha256: string;
  fetchedAt: Date;
  // Structured variant titles of a Shopify product (JSON), null otherwise.
  variantTitles: readonly string[] | null;
}>;

export type SourcePageFetchErrorCode =
  | "invalid-url"
  | "excluded-domain"
  | "robots-disallowed"
  | "refused"
  | "http-error"
  | "network"
  | "timeout"
  | "empty-response"
  | "empty-text"
  | "unexpected";

// What the reviewer reads in the form, per failure.
export const SOURCE_PAGE_FETCH_MESSAGES: Record<SourcePageFetchErrorCode, string> = {
  "invalid-url": "URL invalide : il faut l’adresse d’une page web publique (http ou https).",
  "excluded-domain":
    "Ce site est exclu des sources : ses conditions d’utilisation interdisent ou restreignent la collecte automatique (liste dans source-domain-policy.ts). Utilisez une autre page.",
  "robots-disallowed": "Le site interdit aux robots de lire cette page (robots.txt) : elle ne peut pas servir de source.",
  refused: "Le site a refusé l’accès (403/429) : il n’est plus contacté, cherchez la valeur sur une autre page.",
  "http-error": "La page n’a pas pu être lue (erreur HTTP) : vérifiez l’URL.",
  network: "Le site n’a pas pu être joint (erreur réseau) : réessayez plus tard ou utilisez une autre page.",
  timeout: "Le site n’a pas répondu à temps : réessayez plus tard ou utilisez une autre page.",
  "empty-response":
    "Le site a répondu sans aucun contenu : il filtre probablement les robots. Cette page ne peut pas servir de source ; utilisez-en une autre.",
  "empty-text":
    "La page ne contient aucun texte lisible (contenu affiché par JavaScript ou en image) : elle ne peut pas servir de source.",
  unexpected: "Le téléchargement a échoué de façon inattendue : réessayez ou utilisez une autre page.",
};

export class SourcePageFetchError extends Error {
  constructor(
    readonly code: SourcePageFetchErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "SourcePageFetchError";
  }
}

type FetchLike = (url: string, init: { headers: Record<string, string>; redirect: "follow"; signal: AbortSignal }) => Promise<{
  status: number;
  headers: { get(name: string): string | null };
  arrayBuffer(): Promise<ArrayBuffer>;
}>;

export type SourcePageFetcherDeps = {
  fetch: FetchLike;
  now: () => number;
  sleep: (ms: number) => Promise<void>;
};

const defaultDeps: SourcePageFetcherDeps = {
  fetch: (url, init) => fetch(url, init),
  now: () => Date.now(),
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
};

function sha256(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

export type SourcePageFetcherState = {
  robotsByOrigin: Map<string, { rules: RobotsRules; at: number }>;
  lastRequestAt: Map<string, number>;
  refusedHosts: Set<string>;
};

export function newSourcePageFetcherState(): SourcePageFetcherState {
  return { robotsByOrigin: new Map(), lastRequestAt: new Map(), refusedHosts: new Set() };
}

export function createSourcePageFetcher(deps: SourcePageFetcherDeps = defaultDeps, state: SourcePageFetcherState = newSourcePageFetcherState()) {
  const { robotsByOrigin, lastRequestAt, refusedHosts } = state;

  async function request(url: string, crawlDelayS: number | null) {
    const host = new URL(url).host;
    if (refusedHosts.has(host)) {
      throw new SourcePageFetchError("refused", `${host} a refusé une requête précédente : il n’est plus contacté.`);
    }
    const delayMs = Math.max(MIN_DELAY_S, crawlDelayS ?? 0) * 1000;
    const last = lastRequestAt.get(host);
    if (last !== undefined) {
      const remaining = last + delayMs - deps.now();
      if (remaining > 0) await deps.sleep(remaining);
    }
    lastRequestAt.set(host, deps.now());

    let response: Awaited<ReturnType<FetchLike>>;
    try {
      response = await deps.fetch(url, {
        headers: { "user-agent": SOURCE_PAGE_USER_AGENT, accept: "text/html,application/json" },
        redirect: "follow",
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (error) {
      const name = (error as { name?: string } | null)?.name;
      if (name === "TimeoutError" || name === "AbortError") {
        throw new SourcePageFetchError("timeout", `${url} : pas de réponse en ${TIMEOUT_MS / 1000} s.`);
      }
      throw new SourcePageFetchError("network", `${url} : ${error instanceof Error ? error.message : String(error)}`);
    }
    if (response.status === 403 || response.status === 429) {
      refusedHosts.add(host);
      throw new SourcePageFetchError("refused", `${host} a répondu ${response.status} : arrêt, l’hôte n’est plus contacté.`);
    }
    return { status: response.status, body: decodeBody(new Uint8Array(await response.arrayBuffer()), response.headers.get("content-type")) };
  }

  async function robotsFor(origin: string) {
    const known = robotsByOrigin.get(origin);
    if (known && deps.now() - known.at < ROBOTS_TTL_MS) return known.rules;
    const response = await request(`${origin}/robots.txt`, null);
    // 4xx robots.txt = no restriction; 5xx = the whole site is disallowed.
    const rules: RobotsRules =
      response.status === 200
        ? parseRobots(response.body)
        : response.status >= 500
          ? { rules: [{ allow: false, path: "/" }], crawlDelayS: null }
          : { rules: [], crawlDelayS: null };
    robotsByOrigin.set(origin, { rules, at: deps.now() });
    return rules;
  }

  async function allowedGet(url: string) {
    const robots = await robotsFor(new URL(url).origin);
    if (!isAllowedByRobots(robots, url)) {
      throw new SourcePageFetchError("robots-disallowed", `robots.txt interdit ${url}.`);
    }
    return request(url, robots.crawlDelayS);
  }

  function page(
    url: string,
    fetchUrl: string,
    kind: "shopify" | "html",
    httpStatus: number,
    text: string,
    variantTitles: readonly string[] | null = null,
  ): FetchedSourcePage {
    if (!text.trim()) throw new SourcePageFetchError("empty-text", `Aucun texte lisible dans ${fetchUrl}.`);
    return { url, fetchUrl, kind, httpStatus, text, textSha256: sha256(text), fetchedAt: new Date(deps.now()), variantTitles };
  }

  // Any other failure while downloading (a body that cannot be read, a
  // malformed response…) is a download failure too, never a crash.
  return async function fetchSourcePage(rawUrl: string): Promise<FetchedSourcePage> {
    try {
      return await download(rawUrl);
    } catch (error) {
      if (sourcePageFetchFailure(error)) throw error;
      throw new SourcePageFetchError("unexpected", error instanceof Error ? error.message : String(error));
    }
  };

  async function download(rawUrl: string): Promise<FetchedSourcePage> {
    let url: string;
    try {
      const parsed = new URL(rawUrl.trim());
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") throw new Error("protocol");
      if (PRIVATE_HOST.test(parsed.hostname)) throw new Error("private host");
      parsed.hash = "";
      url = parsed.toString();
    } catch {
      throw new SourcePageFetchError("invalid-url", "URL invalide (page web publique en http ou https attendue).");
    }
    const exclusion = sourceDomainExclusion(url);
    if (exclusion) {
      throw new SourcePageFetchError("excluded-domain", `${exclusion.domain} est exclu des sources (${exclusion.reason}).`);
    }

    if (isShopifyProductUrl(url)) {
      const fetchUrl = shopifyJsonUrl(url);
      const response = await allowedGet(fetchUrl);
      if (response.status === 200) {
        try {
          const { product } = JSON.parse(response.body) as ShopifyProductJson;
          if (product?.title) {
            const titles = (product.variants ?? []).map((variant) => variant.title);
            return page(url, fetchUrl, "shopify", response.status, shopifyProductText(product), titles);
          }
        } catch {
          // Not a Shopify store after all: read the HTML page below.
        }
      }
    }

    const response = await allowedGet(url);
    if (response.status !== 200) {
      throw new SourcePageFetchError("http-error", `${url} a répondu ${response.status}.`);
    }
    // 200 with no body at all: a bot filter (Cloudflare in front of
    // drone-fpv-racer.com, 2026-10-06), not a page without text.
    if (!response.body.trim()) {
      throw new SourcePageFetchError("empty-response", `${url} a répondu 200 sans aucun contenu.`);
    }
    return page(url, url, "html", response.status, htmlToText(mainContentHtml(response.body)).slice(0, MAX_SOURCE_TEXT_CHARS));
  }
}

export type SourcePageFetcher = ReturnType<typeof createSourcePageFetcher>;

// A download failure, recognized by name and code rather than by instanceof:
// after a hot reload, an error thrown by an older copy of this module is not
// an instance of the newer class (dev server, 2026-10-06), and must still
// reach the form instead of crashing the screen.
export function sourcePageFetchFailure(error: unknown): { code: SourcePageFetchErrorCode; message: string; detail: string } | null {
  const candidate = error as { name?: unknown; code?: unknown; message?: unknown } | null;
  if (!candidate || candidate.name !== "SourcePageFetchError" || typeof candidate.code !== "string") return null;
  const code = (candidate.code in SOURCE_PAGE_FETCH_MESSAGES ? candidate.code : "unexpected") as SourcePageFetchErrorCode;
  return { code, message: SOURCE_PAGE_FETCH_MESSAGES[code], detail: typeof candidate.message === "string" ? candidate.message : "" };
}

// The per-host delay, robots.txt and refused hosts hold for the whole server
// process; the CODE is rebuilt on every call, so a hot reload never leaves an
// older fetcher running.
declare global {
  var byfpvSourcePageFetcherState: SourcePageFetcherState | undefined;
}

export function getSourcePageFetcher() {
  globalThis.byfpvSourcePageFetcherState ??= newSourcePageFetcherState();
  return createSourcePageFetcher(defaultDeps, globalThis.byfpvSourcePageFetcherState);
}
