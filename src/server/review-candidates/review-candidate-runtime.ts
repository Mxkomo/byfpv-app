import "server-only";
import postgres from "postgres";
import { loadProviderProductReviewUiDatabaseConfig } from "../provider-product-review/provider-product-review-ui-access";
import { createPostgresReviewCandidateRepository, type ReviewCandidateRepository } from "./postgres-review-candidate-repository";

// Same gate as /review: PROVIDER_PRODUCT_REVIEW_UI_ENABLED=1 and a local
// database only (throws ProviderProductReviewUiAccessError otherwise).

declare global {
  var byfpvReviewCandidateRuntime: { databaseUrl: string; sql: postgres.Sql } | undefined;
}

// Only the connection is kept across requests: the repository is rebuilt on
// each call (cheap), so a hot reload never leaves stale repository code
// running in the dev server.
export function getReviewCandidateRepository(environment: Record<string, string | undefined> = process.env): ReviewCandidateRepository {
  const config = loadProviderProductReviewUiDatabaseConfig(environment);
  let cached = globalThis.byfpvReviewCandidateRuntime;
  if (cached?.databaseUrl !== config.databaseUrl || !cached.sql) {
    cached = { databaseUrl: config.databaseUrl, sql: postgres(config.databaseUrl, { max: 2 }) };
    globalThis.byfpvReviewCandidateRuntime = cached;
  }
  return createPostgresReviewCandidateRepository({ sql: cached.sql });
}
