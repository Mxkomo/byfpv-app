import "server-only";

import postgres, { type Sql } from "postgres";
import {
  loadProductIngestionDatabaseConfig,
  type ProductIngestionDatabaseConfig,
} from "../product-ingestion/database-config";
import { createPostgresBuilderPublicMarketOffersRepository } from "./postgres-builder-public-market-offers-repository";
import type { BuilderPublicMarketOffersRepository } from "./builder-public-market-offers";

type Runtime = {
  databaseUrl: string;
  sql: Sql;
  repository: BuilderPublicMarketOffersRepository;
};

declare global {
  var byfpvBuilderPublicMarketOffersRuntime: Runtime | undefined;
}

function createRuntime(config: ProductIngestionDatabaseConfig): Runtime {
  const sql = postgres(config.databaseUrl, { max: 1 });
  return {
    databaseUrl: config.databaseUrl,
    sql,
    repository: createPostgresBuilderPublicMarketOffersRepository({
      config,
      sql,
    }),
  };
}

export function getBuilderPublicMarketOffersRuntime(
  environment: Record<string, string | undefined> = process.env,
) {
  const config = loadProductIngestionDatabaseConfig(environment);
  const current = globalThis.byfpvBuilderPublicMarketOffersRuntime;
  if (current?.databaseUrl === config.databaseUrl) return current;
  const runtime = createRuntime(config);
  globalThis.byfpvBuilderPublicMarketOffersRuntime = runtime;
  return runtime;
}
