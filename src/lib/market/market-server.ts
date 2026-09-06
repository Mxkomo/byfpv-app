import "server-only";

import { cookies } from "next/headers";
import {
  DEFAULT_MARKET_COUNTRY_CODE,
  MARKET_COOKIE_NAME,
  resolveMarketCountryCodePreference,
  type MarketCountryCode,
} from "./market-context";

/**
 * The market behind every public page. Market selection is hidden from the
 * public UI again — France is the only market with real offer coverage, and
 * a stale byfpv_market cookie pointing anywhere else made every price
 * silently disappear for that visitor (offers are looked up with a strict
 * `country_code = market` filter and no fallback).
 *
 * The country_code plumbing in the database, the ingestion pipeline and
 * SUPPORTED_MARKETS all stay in place; only this read is pinned. Any
 * byfpv_market cookie already sitting in a visitor's browser simply stops
 * being read here and expires on its own.
 */
export async function getActiveMarketCountryCode(): Promise<MarketCountryCode> {
  return DEFAULT_MARKET_COUNTRY_CODE;
}

/**
 * The market examined in the internal /review QA tool, which keeps its own
 * market selector so offers can be checked per country before a rollout.
 * Deliberately separate from getActiveMarketCountryCode() above so the
 * public pages stay pinned to FR no matter what the reviewer selects.
 */
export async function getReviewMarketCountryCode(): Promise<MarketCountryCode> {
  const cookieStore = await cookies();

  return resolveMarketCountryCodePreference(
    cookieStore.get(MARKET_COOKIE_NAME)?.value,
  );
}
