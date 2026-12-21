// Never follow a real AliExpress affiliate link outside production: a click on
// s.click.aliexpress.com (or a visit to a product page carrying our tracking
// id) is recorded against the affiliate account, and clicks from tests, CI or
// local browser checks look like click fraud to the programme.
//
// Two guards use this module:
//   - /out/offer/[offerId] only redirects to the merchant in production
//     (areAffiliateRedirectsEnabled); elsewhere it answers with a stub page
//     naming the destination's host, never the link itself;
//   - every Vitest config loads config/vitest/setup.affiliate-guard.ts, which makes
//     any fetch() to a shopper-facing AliExpress host throw (the affiliate API
//     gateway, api-sg.aliexpress.com, stays reachable for the smoke tests).

/** The affiliate API gateway: an API call, never a click or a page view. */
const ALIEXPRESS_API_HOSTS = new Set(["api-sg.aliexpress.com"]);

/** aliexpress.com and its country/mobile/click subdomains (s.click, fr., m.,
 * www., star.…), aliexpress.us, aliexpress.ru — anything a shopper visits. */
export function isAliExpressShopperUrl(value: string | URL): boolean {
  let hostname: string;
  try {
    hostname = (typeof value === "string" ? new URL(value) : value).hostname.toLowerCase();
  } catch {
    return false;
  }
  if (ALIEXPRESS_API_HOSTS.has(hostname)) return false;
  return /(?:^|\.)aliexpress\.(?:com|us|ru)$/.test(hostname);
}

type AffiliateRedirectEnvironment = Readonly<{
  NODE_ENV?: string;
  VERCEL_ENV?: string;
  BYFPV_AFFILIATE_REDIRECTS?: string;
}>;

/**
 * Real merchant redirects happen in production only: `next build` +
 * `next start` / a Vercel production deployment. Never in tests (NODE_ENV
 * "test"), `next dev`, or a Vercel preview. BYFPV_AFFILIATE_REDIRECTS
 * overrides both ways: "off" for a local `next start` used for browser
 * checks, "on" to check a redirect by hand on purpose.
 */
export function areAffiliateRedirectsEnabled(
  environment: AffiliateRedirectEnvironment = process.env,
): boolean {
  if (environment.BYFPV_AFFILIATE_REDIRECTS === "on") return true;
  if (environment.BYFPV_AFFILIATE_REDIRECTS === "off") return false;
  if (environment.NODE_ENV !== "production") return false;
  return environment.VERCEL_ENV !== "preview" && environment.VERCEL_ENV !== "development";
}

/** Installs a fetch() that refuses shopper-facing AliExpress URLs. Used by
 * the Vitest setup file; returns the original fetch for tests of the guard. */
export function installAliExpressFetchGuard(target: typeof globalThis = globalThis) {
  const originalFetch = target.fetch;
  const guardedFetch: typeof fetch = (input, init) => {
    const url =
      typeof input === "string" || input instanceof URL ? input : input.url;
    if (isAliExpressShopperUrl(url)) {
      return Promise.reject(
        new Error(
          `Garde-fou affilié : un test ne suit jamais un lien AliExpress réel (${new URL(url).hostname}).`,
        ),
      );
    }
    return originalFetch(input, init);
  };
  target.fetch = guardedFetch;
  return originalFetch;
}
