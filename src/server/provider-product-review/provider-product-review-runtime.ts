import "server-only";

import postgres, { type Sql } from "postgres";
import type { ProductIngestionDatabaseConfig } from "../product-ingestion/database-config";
import { createPostgresProviderPublicationReadinessRepository } from "../provider-publication-readiness/postgres-provider-publication-readiness-repository";
import type { ProviderPublicationReadinessRepository } from "../provider-publication-readiness";
import { createPostgresProviderProductReviewRepository } from "./postgres-provider-product-review-repository";
import { loadProviderProductReviewUiDatabaseConfig } from "./provider-product-review-ui-access";
import type { ProviderProductReviewRepository } from "./provider-product-review-types";

type ProviderProductReviewRuntime = {
  databaseUrl: string;
  sql: Sql;
  repository: ProviderProductReviewRepository;
  publicationReadinessRepository: ProviderPublicationReadinessRepository;
};

declare global {
  var byfpvProviderProductReviewRuntime:
    | ProviderProductReviewRuntime
    | undefined;
}

function createRuntime(config: ProductIngestionDatabaseConfig) {
  const sql = postgres(config.databaseUrl, { max: 1 });

  return {
    databaseUrl: config.databaseUrl,
    sql,
    repository: createPostgresProviderProductReviewRepository({
      config,
      sql,
    }),
    publicationReadinessRepository:
      createPostgresProviderPublicationReadinessRepository({
        config,
        sql,
      }),
  };
}

export function getProviderProductReviewRuntime(
  environment: Record<string, string | undefined> = process.env,
) {
  const config = loadProviderProductReviewUiDatabaseConfig(environment);
  const current = globalThis.byfpvProviderProductReviewRuntime;

  if (current?.databaseUrl === config.databaseUrl) {
    return current;
  }

  const runtime = createRuntime(config);

  globalThis.byfpvProviderProductReviewRuntime = runtime;

  return runtime;
}
