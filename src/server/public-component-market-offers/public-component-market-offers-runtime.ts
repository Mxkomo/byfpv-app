import "server-only";

import postgres, { type Sql } from "postgres";
import type { ProductIngestionDatabaseConfig } from "../product-ingestion/database-config";
import { loadProductIngestionDatabaseConfig } from "../product-ingestion/database-config";
import { createPostgresPublicComponentMarketOffersRepository } from "./postgres-public-component-market-offers-repository";
import type { PublicComponentMarketOffersRepository } from "./public-component-market-offers-types";

type PublicComponentMarketOffersRuntime = {
  databaseUrl: string;
  sql: Sql;
  repository: PublicComponentMarketOffersRepository;
};

declare global {
  var byfpvPublicComponentMarketOffersRuntime:
    | PublicComponentMarketOffersRuntime
    | undefined;
}

function createRuntime(config: ProductIngestionDatabaseConfig) {
  const sql = postgres(config.databaseUrl, { max: 1 });

  return {
    databaseUrl: config.databaseUrl,
    sql,
    repository: createPostgresPublicComponentMarketOffersRepository({
      config,
      sql,
    }),
  };
}

export function getPublicComponentMarketOffersRuntime(
  environment: Record<string, string | undefined> = process.env,
) {
  const config = loadProductIngestionDatabaseConfig(environment);
  const current = globalThis.byfpvPublicComponentMarketOffersRuntime;

  if (current?.databaseUrl === config.databaseUrl) {
    return current;
  }

  const runtime = createRuntime(config);

  globalThis.byfpvPublicComponentMarketOffersRuntime = runtime;

  return runtime;
}
