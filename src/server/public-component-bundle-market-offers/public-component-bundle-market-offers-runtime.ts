import "server-only";

import postgres, { type Sql } from "postgres";
import {
  loadProductIngestionDatabaseConfig,
  type ProductIngestionDatabaseConfig,
} from "../product-ingestion/database-config";
import { createPostgresPublicComponentBundleMarketOffersRepository } from "./postgres-public-component-bundle-market-offers-repository";
import type { PublicComponentBundleMarketOffersRepository } from "./public-component-bundle-market-offers-types";

type Runtime = {
  databaseUrl: string;
  sql: Sql;
  repository: PublicComponentBundleMarketOffersRepository;
};

declare global {
  var byfpvPublicComponentBundleMarketOffersRuntime: Runtime | undefined;
}

function createRuntime(config: ProductIngestionDatabaseConfig): Runtime {
  const sql = postgres(config.databaseUrl, { max: 1 });

  return {
    databaseUrl: config.databaseUrl,
    sql,
    repository: createPostgresPublicComponentBundleMarketOffersRepository({
      config,
      sql,
    }),
  };
}

export function getPublicComponentBundleMarketOffersRuntime(
  environment: Record<string, string | undefined> = process.env,
) {
  const config = loadProductIngestionDatabaseConfig(environment);
  const current = globalThis.byfpvPublicComponentBundleMarketOffersRuntime;

  if (current?.databaseUrl === config.databaseUrl) return current;

  const runtime = createRuntime(config);
  globalThis.byfpvPublicComponentBundleMarketOffersRuntime = runtime;
  return runtime;
}
