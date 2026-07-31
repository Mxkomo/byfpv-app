import postgres from "postgres";
import {
  isLocalProductIngestionDatabase,
  loadProductIngestionDatabaseConfig,
} from "../src/server/product-ingestion/database-config";
import { parseProviderProductVariantReprocessingCliArgs } from "../src/server/provider-product-variants/provider-product-variant-reprocessing-cli";
import { createPostgresProviderProductVariantReprocessingSourceRepository } from "../src/server/provider-product-variants/postgres-provider-product-variant-reprocessing-source-repository";
import { createPostgresProviderProductVariantResolutionRepository } from "../src/server/provider-product-variants/postgres-provider-product-variant-resolution-repository";
import { reprocessProviderProductVariants } from "../src/server/provider-product-variants/provider-product-variant-reprocessing";

function loadLocalEnvironment() {
  for (const path of [".env.local", ".env"]) {
    try {
      process.loadEnvFile(path);
    } catch (error) {
      const code =
        error && typeof error === "object" && "code" in error
          ? String(error.code)
          : "";

      if (code !== "ENOENT") {
        throw error;
      }
    }
  }
}

async function main() {
  loadLocalEnvironment();
  const input = parseProviderProductVariantReprocessingCliArgs(
    process.argv.slice(2),
  );
  const config = loadProductIngestionDatabaseConfig(process.env);

  if (!isLocalProductIngestionDatabase(config)) {
    throw new Error(
      "Retraitement refusé : DATABASE_URL doit cibler une base locale.",
    );
  }

  const sql = postgres(config.databaseUrl, { max: 1 });

  try {
    const result = await reprocessProviderProductVariants({
      sourceRepository:
        createPostgresProviderProductVariantReprocessingSourceRepository({
          config,
          sql,
        }),
      resolutionRepository:
        createPostgresProviderProductVariantResolutionRepository({
          config,
          sql,
        }),
      input,
    });

    console.info(JSON.stringify(result, null, 2));
  } finally {
    await sql.end({ timeout: 5 });
  }
}

main().catch((error: unknown) => {
  console.error(
    JSON.stringify(
      {
        ok: false,
        error: error instanceof Error ? error.message : "Retraitement impossible.",
      },
      null,
      2,
    ),
  );
  process.exitCode = 1;
});
