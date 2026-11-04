// Read-only audit of a lot's source domains before any collection: for each
// domain, its robots.txt (User-agent: * rules that touch product pages or the
// Shopify product JSON) and its terms of use, scanned for clauses about
// automated collection. Writes nothing but the fetch cache and the JSON
// report; the decision per domain is taken by a human from the quoted clauses.
//
//   node --import tsx experiments/densification-extraction/terms-audit.ts \
//     --domains betafpv.com,newbeedrone.com --out experiments/densification-extraction/lots/<lot>/terms-audit.json

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { htmlToText } from "../../src/server/source-pages/html-text";
import { isAllowedByRobots, parseRobots } from "../../src/server/source-pages/robots";
import { FetchRefusedError, politeFetch, type CachedResponse } from "./fetcher";

// Usual terms pages: Shopify's policy route first, then the common slugs.
const TERMS_PATHS = [
  "/policies/terms-of-service",
  "/pages/terms-of-service",
  "/pages/terms-and-conditions",
  "/terms-of-service",
  "/terms-and-conditions",
  "/terms-conditions",
  "/terms",
];

const TERMS_LINK = /href="([^"#]*(?:terms|condition|cgv|cgu|legal|mentions|agb|nutzungsbedingungen|tos)[^"#]*)"/gi;

// Clauses about bots, scraping or data extraction (EN/FR/DE).
const CLAUSE = /robot|spider|crawl|scrap|data[\s-]?mining|harvest|automated (?:means|system|device|tool|access)|extraction tool|aspir|extraction automatis|collecte automatis/i;

type DomainReport = {
  domain: string;
  robots: { status: number | null; crawlDelayS: number | null; productPathAllowed: boolean | null; productJsonAllowed: boolean | null; disallows: string[] };
  termsUrl: string | null;
  termsStatus: number | null;
  clauses: string[];
  skipped?: string[];
  error?: string;
};

function arg(name: string) {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function sentencesAround(text: string) {
  const out: string[] = [];
  for (const match of text.matchAll(new RegExp(CLAUSE.source, "gi"))) {
    const start = Math.max(0, text.lastIndexOf(".", match.index! - 1) + 1, match.index! - 400);
    const endDot = text.indexOf(".", match.index! + match[0].length);
    const end = Math.min(text.length, endDot < 0 ? match.index! + 400 : endDot + 1, match.index! + 500);
    const sentence = text.slice(start, end).replace(/\s+/g, " ").trim();
    if (!out.includes(sentence)) out.push(sentence);
  }
  return out;
}

type FetchOutcome = CachedResponse | { refused: string } | { failed: string };

async function tryFetch(url: string): Promise<FetchOutcome> {
  try {
    return await politeFetch(url, { termsAudit: true });
  } catch (error) {
    if (error instanceof FetchRefusedError) return { refused: String(error.message) };
    return { failed: String(error) };
  }
}

function failureOf(outcome: FetchOutcome) {
  return "refused" in outcome ? outcome.refused : "failed" in outcome ? outcome.failed : null;
}

async function auditDomain(domain: string): Promise<DomainReport> {
  const origin = `https://${domain}`;
  const report: DomainReport = {
    domain,
    robots: { status: null, crawlDelayS: null, productPathAllowed: null, productJsonAllowed: null, disallows: [] },
    termsUrl: null,
    termsStatus: null,
    clauses: [],
  };

  const robots = await tryFetch(`${origin}/robots.txt`);
  const robotsFailure = failureOf(robots);
  if (robotsFailure !== null || "refused" in robots || "failed" in robots) {
    report.error = robotsFailure ?? undefined;
    return report;
  }
  report.robots.status = robots.status;
  if (robots.status === 200) {
    const rules = parseRobots(robots.body);
    report.robots.crawlDelayS = rules.crawlDelayS;
    report.robots.disallows = rules.rules.filter((rule) => !rule.allow).map((rule) => rule.path);
    report.robots.productPathAllowed = isAllowedByRobots(rules, `${origin}/products/example`);
    report.robots.productJsonAllowed = isAllowedByRobots(rules, `${origin}/products/example.json`);
  }

  // Terms: the common paths first, then a link from the home page footer.
  const candidates = [...TERMS_PATHS.map((termsPath) => `${origin}${termsPath}`)];
  let found = false;
  for (const url of candidates) {
    const page = await tryFetch(url);
    const reason = failureOf(page);
    if (reason !== null || "refused" in page || "failed" in page) {
      if (reason === null) continue;
      // A 403/429 stops the host for good; a robots.txt refusal only skips
      // that path.
      if (/^(?:403|429) /.test(reason)) {
        report.error = reason;
        return report;
      }
      report.skipped = [...(report.skipped ?? []), reason];
      continue;
    }
    const text = htmlToText(page.body);
    if (page.status === 200 && /terms|conditions|agreement/i.test(text) && text.length > 1500) {
      report.termsUrl = url;
      report.termsStatus = page.status;
      report.clauses = sentencesAround(text);
      found = true;
      break;
    }
  }
  if (!found) {
    const home = await tryFetch(`${origin}/`);
    if (!("refused" in home) && !("failed" in home) && home.status === 200) {
      const links = [...home.body.matchAll(TERMS_LINK)].map((match) => new URL(match[1]!, origin).toString());
      for (const url of [...new Set(links)].filter((link) => new URL(link).host.endsWith(domain.replace(/^www\./, ""))).slice(0, 4)) {
        const page = await tryFetch(url);
        const failure = failureOf(page);
        if (failure !== null || "refused" in page || "failed" in page) {
          if (failure !== null) report.skipped = [...(report.skipped ?? []), failure];
          continue;
        }
        if (page.status !== 200) continue;
        const text = htmlToText(page.body);
        report.termsUrl = url;
        report.termsStatus = page.status;
        report.clauses = sentencesAround(text);
        if (/terms|conditions|agreement|conditions générales|geschäftsbedingungen/i.test(text)) break;
      }
    }
  }
  return report;
}

async function main() {
  const domains = (arg("domains") ?? "").split(",").map((domain) => domain.trim()).filter(Boolean);
  const out = arg("out");
  if (!domains.length || !out) throw new Error("--domains a,b,c --out <file.json> requis");
  // Domains in parallel: the fetcher spaces requests per host, not globally.
  const reports = await Promise.all(domains.map(auditDomain));
  await mkdir(path.dirname(out), { recursive: true });
  await writeFile(out, JSON.stringify({ auditedAt: new Date().toISOString(), reports }, null, 2) + "\n");
  for (const report of reports) {
    console.log(
      `${report.domain}: robots ${report.robots.status ?? "—"} produits ${report.robots.productPathAllowed ?? "?"} json ${report.robots.productJsonAllowed ?? "?"} · CGU ${report.termsUrl ?? "introuvables"} · ${report.clauses.length} clause(s)${report.skipped?.length ? ` · ${report.skipped.length} chemin(s) refusé(s)` : ""}${report.error ? ` · ${report.error}` : ""}`,
    );
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
