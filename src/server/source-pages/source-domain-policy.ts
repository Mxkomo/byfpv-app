// Source domains the densification collector and the review tool must never
// read, decided per domain from its robots.txt and terms of use before any
// collection (audit of 2026-11-04,
// docs/review-lot-tinywhoop-1s-2026-11.md §1;
// experiments/densification-extraction/terms-audit.ts). A host matches a
// domain when it is the domain or one of its subdomains.
//
// Reasons:
//   "terms-prohibit"  the terms of use forbid robots / crawling / scraping;
//   "terms-restrict"  the terms restrict any use of the site's content to
//                     shopping on it (no robot clause, excluded by caution);
//   "terms-unread"    the terms could not be read by the robot (robots.txt
//                     disallows the page) — excluded until a human reads them;
//   "robot-refused"   the site answered 403 to our robot.

export type SourceDomainExclusionReason = "terms-prohibit" | "terms-restrict" | "terms-unread" | "robot-refused";

export type SourceDomainExclusion = Readonly<{
  domain: string;
  reason: SourceDomainExclusionReason;
  // Where the decision comes from (terms URL, clause), for the record.
  evidence: string;
  decidedOn: string;
}>;

const SHOPIFY_SCRAPE_CLAUSE = "« (i) to spam, phish, pharm, pretext, spider, crawl, or scrape »";

export const EXCLUDED_SOURCE_DOMAINS: readonly SourceDomainExclusion[] = [
  { domain: "betafpv.com", reason: "terms-prohibit", evidence: `https://betafpv.com/policies/terms-of-service ${SHOPIFY_SCRAPE_CLAUSE}`, decidedOn: "2026-11-04" },
  { domain: "newbeedrone.com", reason: "terms-prohibit", evidence: `https://newbeedrone.com/pages/terms-and-conditions ${SHOPIFY_SCRAPE_CLAUSE}`, decidedOn: "2026-11-04" },
  { domain: "caddxfpv.com", reason: "terms-prohibit", evidence: `https://caddxfpv.com/policies/terms-of-service ${SHOPIFY_SCRAPE_CLAUSE}`, decidedOn: "2026-11-04" },
  {
    domain: "dji.com",
    reason: "terms-prohibit",
    evidence: "https://www.dji.com/terms « Use any robot, spambot, spider, crawler, scraper or other automated means […] to access the Site or to extract data »",
    decidedOn: "2026-11-04",
  },
  {
    domain: "foxeer.com",
    reason: "terms-prohibit",
    evidence: "https://www.foxeer.com/termsconditions-a-3 « The use of data mining, robots, or similar data gathering and extraction tools […] is strictly prohibited »",
    decidedOn: "2026-11-04",
  },
  { domain: "geprc.com", reason: "terms-prohibit", evidence: `https://geprc.com/terms-conditions/ ${SHOPIFY_SCRAPE_CLAUSE}`, decidedOn: "2026-11-04" },
  {
    domain: "pyrodrone.com",
    reason: "terms-restrict",
    evidence: "https://pyrodrone.com/policies/terms-of-service « You may use the content of this site only for the purpose of shopping on this site »",
    decidedOn: "2026-11-04",
  },
  {
    domain: "rotorama.com",
    reason: "terms-restrict",
    evidence: "https://rotorama.com/obchodni-podminky « The content of these pages may not be copied, further distributed or otherwise processed, except for acts related to the process of purchasing goods »",
    decidedOn: "2026-11-04",
  },
  { domain: "racedayquads.com", reason: "terms-unread", evidence: "robots.txt disallows /policies/terms-of-service", decidedOn: "2026-11-04" },
  { domain: "wrekd.com", reason: "terms-unread", evidence: "robots.txt disallows /policies/terms-of-service", decidedOn: "2026-11-04" },
  { domain: "drone-fpv-racer.com", reason: "terms-unread", evidence: "pages served empty to the robot (bot filter)", decidedOn: "2026-11-04" },
  { domain: "gemfanhobby.com", reason: "robot-refused", evidence: "403 on /robots.txt", decidedOn: "2026-11-04" },
  { domain: "getfpv.com", reason: "robot-refused", evidence: "403 on /robots.txt", decidedOn: "2026-11-04" },
];

export function sourceDomainExclusion(url: string | URL): SourceDomainExclusion | null {
  let host: string;
  try {
    host = (typeof url === "string" ? new URL(url) : url).hostname.toLowerCase().replace(/\.$/, "");
  } catch {
    return null;
  }
  return EXCLUDED_SOURCE_DOMAINS.find((entry) => host === entry.domain || host.endsWith(`.${entry.domain}`)) ?? null;
}
