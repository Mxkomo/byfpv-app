import { z } from "zod";
import { ProductIngestionError } from "./product-ingestion-errors";

export type ProductIngestionDatabaseConfig = {
  databaseUrl: string;
};

export type ProductIngestionDatabaseDiagnostic = {
  configured: boolean;
  host: string | null;
  database: string | null;
};

const DatabaseEnvironmentSchema = z.object({
  DATABASE_URL: z.string().trim().min(1).optional(),
});

export function isLocalDatabaseHostname(hostname: string) {
  const normalized = hostname.toLowerCase().replace(/^\[/, "").replace(/\]$/, "");

  return (
    normalized === "localhost" ||
    normalized === "127.0.0.1" ||
    normalized === "::1"
  );
}

function parseDatabaseUrl(value: string) {
  try {
    const url = new URL(value);

    if (url.protocol !== "postgresql:" && url.protocol !== "postgres:") {
      throw new Error("Invalid protocol.");
    }

    return url;
  } catch {
    throw new ProductIngestionError(
      "configuration",
      "Configuration DATABASE_URL invalide.",
    );
  }
}

export function loadProductIngestionDatabaseConfig(
  environment: Record<string, string | undefined>,
): ProductIngestionDatabaseConfig {
  const parsed = DatabaseEnvironmentSchema.safeParse(environment);

  if (!parsed.success || !parsed.data.DATABASE_URL) {
    throw new ProductIngestionError(
      "configuration",
      "DATABASE_URL serveur manquant.",
    );
  }

  parseDatabaseUrl(parsed.data.DATABASE_URL);

  return {
    databaseUrl: parsed.data.DATABASE_URL,
  };
}

export function getProductIngestionDatabaseDiagnostic(
  config: ProductIngestionDatabaseConfig,
): ProductIngestionDatabaseDiagnostic {
  const url = parseDatabaseUrl(config.databaseUrl);
  const database = url.pathname.replace(/^\//, "") || null;

  return {
    configured: true,
    host: url.hostname,
    database,
  };
}

export function isLocalProductIngestionDatabase(config: ProductIngestionDatabaseConfig) {
  return isLocalDatabaseHostname(parseDatabaseUrl(config.databaseUrl).hostname);
}
