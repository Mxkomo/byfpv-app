import postgres from "postgres";
import { createAliExpressClient } from "../src/server/aliexpress/aliexpress-client";
import { loadAliExpressConfig } from "../src/server/aliexpress/aliexpress-config";
import { AliExpressError } from "../src/server/aliexpress/aliexpress-errors";
import { AliExpressCategoryImportError } from "../src/server/aliexpress-category-ingestion/aliexpress-category-ingestion";
import { createPostgresAliExpressCategoryImportLookupRepository } from "../src/server/aliexpress-category-ingestion/postgres-aliexpress-category-import-lookup-repository";
import {
  createSafeAliExpressVideoTransmitterImportSummary,
  assertLocalAliExpressVideoTransmitterImportDatabase,
  runAliExpressVideoTransmitterImport,
} from "../src/server/aliexpress-video-transmitter-ingestion/aliexpress-video-transmitter-ingestion";
import { parseAliExpressVideoTransmitterImportCliArgs } from "../src/server/aliexpress-video-transmitter-ingestion/aliexpress-video-transmitter-import-cli";
import { createPostgresProductClassificationRepository } from "../src/server/product-classification/postgres-product-classification-repository";
import { createAliExpressProductIngestionSource } from "../src/server/product-ingestion/aliexpress-product-ingestion-source";
import { loadProductIngestionDatabaseConfig } from "../src/server/product-ingestion/database-config";
import { ProductIngestionError } from "../src/server/product-ingestion/product-ingestion-errors";
import { createPostgresProductIngestionRepository } from "../src/server/product-ingestion/postgres-product-ingestion-repository";
import { createPostgresProductSpecExtractionRepository } from "../src/server/product-spec-extraction/postgres-product-spec-repository";
import { createPostgresProviderMarketOfferRepository } from "../src/server/provider-market-offers/postgres-provider-market-offer-repository";

function loadLocalEnvironment() {
  for (const path of [".env.local", ".env"]) {
    try {
      process.loadEnvFile(path);
    } catch (error) {
      const code = error && typeof error === "object" && "code" in error
        ? String(error.code)
        : "";
      if (code !== "ENOENT") throw error;
    }
  }
}

function safeCliError(error: unknown) {
  if (error instanceof AliExpressError) {
    return { ok: false, error: error.toSafeDetails() };
  }

  if (
    error instanceof AliExpressCategoryImportError ||
    error instanceof ProductIngestionError
  ) {
    return { ok: false, error: { code: error.code, message: error.message } };
  }

  return {
    ok: false,
    error: {
      code: "unexpected-error",
      message: "Import Video Transmitter AliExpress impossible.",
    },
  };
}

async function main() {
  loadLocalEnvironment();
  const options = parseAliExpressVideoTransmitterImportCliArgs(
    process.argv.slice(2),
  );
  const aliexpressConfig = loadAliExpressConfig(process.env);
  const client = createAliExpressClient({ config: aliexpressConfig });
  const source = createAliExpressProductIngestionSource({ client });
  const databaseConfig = loadProductIngestionDatabaseConfig(process.env);

  assertLocalAliExpressVideoTransmitterImportDatabase(databaseConfig);

  const sql = postgres(databaseConfig.databaseUrl, { max: 1 });

  try {
    const lookupRepository =
      createPostgresAliExpressCategoryImportLookupRepository({
        config: databaseConfig,
        sql,
      });
    const summary = await runAliExpressVideoTransmitterImport({
      source,
      lookupRepository,
      repositories: options.execute
        ? {
            productIngestion: createPostgresProductIngestionRepository({
              config: databaseConfig,
              sql,
            }),
            classification: createPostgresProductClassificationRepository({
              config: databaseConfig,
              sql,
            }),
            specExtraction: createPostgresProductSpecExtractionRepository({
              config: databaseConfig,
              sql,
            }),
            marketOffer: createPostgresProviderMarketOfferRepository({
              config: databaseConfig,
              sql,
            }),
          }
        : undefined,
      input: {
        query: options.query,
        limit: options.limit,
        market: options.market,
        dryRun: options.dryRun,
      },
    });

    console.info(
      JSON.stringify(
        createSafeAliExpressVideoTransmitterImportSummary(summary),
        null,
        2,
      ),
    );
  } finally {
    await sql.end({ timeout: 5 });
  }
}

main().catch((error: unknown) => {
  console.error(JSON.stringify(safeCliError(error), null, 2));
  process.exitCode = 1;
});
