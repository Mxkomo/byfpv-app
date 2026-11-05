import "server-only";
import postgres from "postgres";
import { loadProviderProductReviewUiDatabaseConfig } from "../provider-product-review/provider-product-review-ui-access";
import { createPostgresOfferMatches, type OfferMatches } from "./postgres-offer-matches";
import { createPostgresVariantOfferProposals, type PostgresVariantOfferProposals } from "./postgres-variant-offer-proposals";

// Same gate as /review: PROVIDER_PRODUCT_REVIEW_UI_ENABLED=1 and a local
// database only (throws ProviderProductReviewUiAccessError otherwise). Only
// the connection is cached, so a hot reload never keeps stale code.

declare global {
  var byfpvOfferMatchesRuntime: { databaseUrl: string; sql: postgres.Sql } | undefined;
}

function connection(environment: Record<string, string | undefined>) {
  const config = loadProviderProductReviewUiDatabaseConfig(environment);
  let cached = globalThis.byfpvOfferMatchesRuntime;
  if (cached?.databaseUrl !== config.databaseUrl || !cached.sql) {
    cached = { databaseUrl: config.databaseUrl, sql: postgres(config.databaseUrl, { max: 2 }) };
    globalThis.byfpvOfferMatchesRuntime = cached;
  }
  return cached.sql;
}

export function getOfferMatches(environment: Record<string, string | undefined> = process.env): OfferMatches {
  return createPostgresOfferMatches(connection(environment));
}

/** Variant-level offer proposals (SKU API), same gate and connection. */
export function getVariantOfferProposals(environment: Record<string, string | undefined> = process.env): PostgresVariantOfferProposals {
  return createPostgresVariantOfferProposals(connection(environment));
}
