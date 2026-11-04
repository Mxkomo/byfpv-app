// Polite fetcher for the densification prototype.
//
// - reads and honours robots.txt (User-agent: * group, Allow/Disallow
//   longest-match, Crawl-delay);
// - at least MIN_DELAY_S between two requests to the same host, more if
//   Crawl-delay asks for it;
// - identifiable User-Agent;
// - stops the whole run on 403/429 (never retries around a refusal);
// - every response is cached on disk (gitignored .cache/), so re-running the
//   evaluation never hits the network again.

import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { decodeBody } from "../../src/server/source-pages/decode-body";
import { isAllowedByRobots, parseRobots, type RobotsRules } from "../../src/server/source-pages/robots";
import { sourceDomainExclusion } from "../../src/server/source-pages/source-domain-policy";

export const USER_AGENT =
  "ByFPVBot/0.1 (densification prototype; +https://www.byfpv.com)";
const MIN_DELAY_S = 10;
const CACHE_DIR = path.join(import.meta.dirname, ".cache");

export type CachedResponse = {
  url: string;
  status: number;
  contentType: string | null;
  fetchedAt: string;
  body: string;
  sha256: string;
};

export class FetchRefusedError extends Error {}

const lastRequestAt = new Map<string, number>();
// A host that answered 403/429 is never contacted again (persisted in
// .cache/blocked-hosts.json so later runs honour it too).
const BLOCKED_HOSTS_PATH = path.join(CACHE_DIR, "blocked-hosts.json");
let blockedHosts: Set<string> | null = null;

async function loadBlockedHosts() {
  if (!blockedHosts) {
    try {
      blockedHosts = new Set(JSON.parse(await readFile(BLOCKED_HOSTS_PATH, "utf8")) as string[]);
    } catch {
      blockedHosts = new Set();
    }
  }
  return blockedHosts;
}
const robotsCache = new Map<string, RobotsRules>();

function sha256(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

function cachePath(url: string) {
  return path.join(CACHE_DIR, `${sha256(url).slice(0, 24)}.json`);
}

async function readCache(url: string): Promise<CachedResponse | null> {
  try {
    return JSON.parse(await readFile(cachePath(url), "utf8")) as CachedResponse;
  } catch {
    return null;
  }
}

async function wait(host: string, crawlDelayS: number | null) {
  const delayMs = Math.max(MIN_DELAY_S, crawlDelayS ?? 0) * 1000;
  const last = lastRequestAt.get(host);

  if (last !== undefined) {
    const remaining = last + delayMs - Date.now();

    if (remaining > 0) {
      await new Promise((resolve) => setTimeout(resolve, remaining));
    }
  }

  lastRequestAt.set(host, Date.now());
}

async function rawFetch(url: string, crawlDelayS: number | null) {
  const host = new URL(url).host;

  const blocked = await loadBlockedHosts();

  if (blocked.has(host)) {
    throw new FetchRefusedError(`${host} refused an earlier request: not contacted again`);
  }

  await wait(host, crawlDelayS);

  const response = await fetch(url, {
    headers: { "user-agent": USER_AGENT, accept: "text/html,application/json" },
    redirect: "follow",
  });
  const body = decodeBody(new Uint8Array(await response.arrayBuffer()), response.headers.get("content-type"));
  const cached: CachedResponse = {
    url,
    status: response.status,
    contentType: response.headers.get("content-type"),
    fetchedAt: new Date().toISOString(),
    body,
    sha256: sha256(body),
  };

  console.error(`[fetch] ${response.status} ${url}`);

  if (response.status === 403 || response.status === 429) {
    blocked.add(host);
    await mkdir(CACHE_DIR, { recursive: true });
    await writeFile(BLOCKED_HOSTS_PATH, JSON.stringify([...blocked]));
    throw new FetchRefusedError(`${response.status} on ${url}: stopping`);
  }

  await mkdir(CACHE_DIR, { recursive: true });
  await writeFile(cachePath(url), JSON.stringify(cached));

  return cached;
}

async function robotsFor(origin: string): Promise<RobotsRules> {
  const known = robotsCache.get(origin);
  if (known) return known;

  const robotsUrl = `${origin}/robots.txt`;
  const response = (await readCache(robotsUrl)) ?? (await rawFetch(robotsUrl, null));
  // 4xx robots.txt = no restriction; 5xx = treat the whole site as
  // disallowed (same reading as the major crawlers).
  const rules =
    response.status === 200
      ? parseRobots(response.body)
      : response.status >= 500
        ? { rules: [{ allow: false, path: "/" }], crawlDelayS: null }
        : { rules: [], crawlDelayS: null };

  robotsCache.set(origin, rules);

  return rules;
}

// A domain excluded by the source policy (terms of use, source-domain-
// policy.ts) is never read, not even from the cache: only the terms audit
// reads such a domain, and only its robots.txt and terms pages.
export async function politeFetch(url: string, options: { termsAudit?: boolean } = {}): Promise<CachedResponse> {
  const exclusion = sourceDomainExclusion(url);
  if (exclusion && !options.termsAudit) {
    throw new FetchRefusedError(`${exclusion.domain} is excluded from sources (${exclusion.reason}): not read`);
  }
  const cached = await readCache(url);
  if (cached) return cached;

  const origin = new URL(url).origin;
  const robots = await robotsFor(origin);

  if (!isAllowedByRobots(robots, url)) {
    throw new FetchRefusedError(`robots.txt disallows ${url}`);
  }

  return rawFetch(url, robots.crawlDelayS);
}

export async function robotsSummary(origin: string) {
  const robots = await robotsFor(origin);

  return {
    crawlDelayS: robots.crawlDelayS,
    effectiveDelayS: Math.max(MIN_DELAY_S, robots.crawlDelayS ?? 0),
    ruleCount: robots.rules.length,
  };
}
