import "server-only";

import postgres, { type Sql } from "postgres";
import { loadProductIngestionDatabaseConfig } from "../product-ingestion/database-config";
import { createPostgresBuilderPublicMarketOffersRepository } from "./postgres-builder-public-market-offers-repository";
import type { BuilderPublicMarketOffersRepository } from "./builder-public-market-offers";

type Runtime = {
  databaseUrl: string | null;
  sql: Sql | null;
  repository: BuilderPublicMarketOffersRepository;
};

declare global {
  var byfpvBuilderPublicMarketOffersRuntime: Runtime | undefined;
}

function tryLoadDatabaseUrl(
  environment: Record<string, string | undefined>,
): string | null {
  try {
    return loadProductIngestionDatabaseConfig(environment).databaseUrl;
  } catch {
    // DATABASE_URL absent ou invalide — les offres de bundle restent vides,
    // les offres de composant public restent accessibles via Supabase.
    return null;
  }
}

function createRuntime(databaseUrl: string | null): Runtime {
  const sql = databaseUrl ? postgres(databaseUrl, { max: 1 }) : null;
  return {
    databaseUrl,
    sql,
    repository: createPostgresBuilderPublicMarketOffersRepository({ sql }),
  };
}

export function getBuilderPublicMarketOffersRuntime(
  environment: Record<string, string | undefined> = process.env,
) {
  const databaseUrl = tryLoadDatabaseUrl(environment);
  const current = globalThis.byfpvBuilderPublicMarketOffersRuntime;
  if (current?.databaseUrl === databaseUrl) return current;
  const runtime = createRuntime(databaseUrl);
  globalThis.byfpvBuilderPublicMarketOffersRuntime = runtime;
  return runtime;
}
