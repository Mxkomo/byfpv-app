import postgres from "postgres";
import { createAliExpressClient } from "../src/server/aliexpress/aliexpress-client";
import { loadAliExpressConfig } from "../src/server/aliexpress/aliexpress-config";
import { AliExpressError } from "../src/server/aliexpress/aliexpress-errors";
import {
  AliExpressMotorImportError,
  createSafeAliExpressMotorImportSummary,
  runAliExpressMotorImport,
} from "../src/server/aliexpress-motor-ingestion/aliexpress-motor-ingestion";
import { parseAliExpressMotorImportCliArgs } from "../src/server/aliexpress-motor-ingestion/aliexpress-motor-import-cli";
import { createPostgresProductClassificationRepository } from "../src/server/product-classification/postgres-product-classification-repository";
import {
  createAliExpressProductIngestionSource,
} from "../src/server/product-ingestion/aliexpress-product-ingestion-source";
import {
  isLocalProductIngestionDatabase,
  loadProductIngestionDatabaseConfig,
} from "../src/server/product-ingestion/database-config";
import { ProductIngestionError } from "../src/server/product-ingestion/product-ingestion-errors";
import { createPostgresProductIngestionRepository } from "../src/server/product-ingestion/postgres-product-ingestion-repository";
import { createPostgresProviderProductStructuredSpecSourceRepository } from "../src/server/provider-product-structured-spec-source/postgres-provider-product-structured-spec-source-repository";
import { createPostgresProviderMarketOfferRepository } from "../src/server/provider-market-offers/postgres-provider-market-offer-repository";
import { createPostgresProviderProductVariantResolutionRepository } from "../src/server/provider-product-variants/postgres-provider-product-variant-resolution-repository";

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

function safeCliError(error: unknown) {
  if (error instanceof AliExpressError) {
    return {
      ok: false,
      error: error.toSafeDetails(),
    };
  }

  if (
    error instanceof AliExpressMotorImportError ||
    error instanceof ProductIngestionError
  ) {
    return {
      ok: false,
      error: {
        code: error.code,
        message: error.message,
      },
    };
  }

  return {
    ok: false,
    error: {
      code: "unexpected-error",
      message: "Import Motor AliExpress impossible.",
    },
  };
}

async function main() {
  loadLocalEnvironment();

  const options = parseAliExpressMotorImportCliArgs(process.argv.slice(2));
  const aliexpressConfig = loadAliExpressConfig(process.env);
  const client = createAliExpressClient({ config: aliexpressConfig });
  const source = createAliExpressProductIngestionSource({ client });

  if (options.dryRun) {
    const summary = await runAliExpressMotorImport({
      source,
      input: options,
    });

    console.info(JSON.stringify(createSafeAliExpressMotorImportSummary(summary), null, 2));
    return;
  }

  const databaseConfig = loadProductIngestionDatabaseConfig(process.env);

  if (!isLocalProductIngestionDatabase(databaseConfig)) {
    throw new AliExpressMotorImportError(
      "configuration",
      "Écriture AliExpress refusée: DATABASE_URL doit cibler une base locale.",
    );
  }

  const sql = postgres(databaseConfig.databaseUrl, { max: 1 });

  try {
    const summary = await runAliExpressMotorImport({
      source,
      repositories: {
        productIngestion: createPostgresProductIngestionRepository({
          config: databaseConfig,
          sql,
        }),
        classification: createPostgresProductClassificationRepository({
          config: databaseConfig,
          sql,
        }),
        structuredSpecSource:
          createPostgresProviderProductStructuredSpecSourceRepository({
          config: databaseConfig,
          sql,
          }),
        marketOffer: createPostgresProviderMarketOfferRepository({
          config: databaseConfig,
          sql,
        }),
        variantResolution:
          createPostgresProviderProductVariantResolutionRepository({
            config: databaseConfig,
            sql,
          }),
      },
      input: options,
    });

    console.info(JSON.stringify(createSafeAliExpressMotorImportSummary(summary), null, 2));
  } finally {
    await sql.end({ timeout: 5 });
  }
}

main().catch((error: unknown) => {
  console.error(JSON.stringify(safeCliError(error), null, 2));
  process.exitCode = 1;
});
