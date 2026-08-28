import postgres from "postgres";
import { createAliExpressClient } from "../src/server/aliexpress/aliexpress-client";
import { loadAliExpressConfig } from "../src/server/aliexpress/aliexpress-config";
import { AliExpressError } from "../src/server/aliexpress/aliexpress-errors";
import { AliExpressCategoryImportError } from "../src/server/aliexpress-category-ingestion/aliexpress-category-ingestion";
import { createPostgresAliExpressCategoryImportLookupRepository } from "../src/server/aliexpress-category-ingestion/postgres-aliexpress-category-import-lookup-repository";
import {
  createSafeAliExpressFlightControllerImportSummary,
  assertLocalAliExpressFlightControllerImportDatabase,
  runAliExpressFlightControllerImport,
} from "../src/server/aliexpress-flight-controller-ingestion/aliexpress-flight-controller-ingestion";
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

function requiredFlagValue(args: readonly string[], index: number, flag: string) {
  const value = args[index + 1];
  if (!value || value.startsWith("--")) {
    throw new AliExpressCategoryImportError(
      "invalid-input",
      `Valeur manquante pour ${flag}.`,
    );
  }
  return value;
}

function parseArgs(argv: readonly string[]) {
  let query: string | null = null;
  let limit = 10;
  let market = "FR";
  let dryRun = false;
  let execute = false;
  let confirmLocalWrite = false;

  for (let index = 0; index < argv.length; index += 1) {
    const flag = argv[index];
    if (flag === "--dry-run") {
      dryRun = true;
    } else if (flag === "--execute") {
      execute = true;
    } else if (flag === "--confirm-local-write") {
      confirmLocalWrite = true;
    } else if (flag === "--query") {
      query = requiredFlagValue(argv, index, flag);
      index += 1;
    } else if (flag === "--limit") {
      limit = Number(requiredFlagValue(argv, index, flag));
      index += 1;
    } else if (flag === "--market") {
      market = requiredFlagValue(argv, index, flag);
      index += 1;
    } else {
      throw new AliExpressCategoryImportError(
        "invalid-input",
        `Option d'import contrôleur de vol AliExpress inconnue: ${flag ?? ""}.`,
      );
    }
  }

  if (!query) {
    throw new AliExpressCategoryImportError("invalid-input", "--query requis.");
  }
  if (dryRun === execute) {
    throw new AliExpressCategoryImportError(
      "invalid-input",
      "Choisissez exactement --dry-run ou --execute.",
    );
  }
  if (execute && !confirmLocalWrite) {
    throw new AliExpressCategoryImportError(
      "invalid-input",
      "--execute exige --confirm-local-write.",
    );
  }

  return { query, limit, market: market as "FR", dryRun, execute };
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
      message: "Import contrôleur de vol AliExpress impossible.",
    },
  };
}

async function main() {
  loadLocalEnvironment();
  const options = parseArgs(process.argv.slice(2));
  const aliexpressConfig = loadAliExpressConfig(process.env);
  const client = createAliExpressClient({ config: aliexpressConfig });
  const source = createAliExpressProductIngestionSource({ client });
  const databaseConfig = loadProductIngestionDatabaseConfig(process.env);

  assertLocalAliExpressFlightControllerImportDatabase(databaseConfig);

  const sql = postgres(databaseConfig.databaseUrl, { max: 1 });

  try {
    const lookupRepository =
      createPostgresAliExpressCategoryImportLookupRepository({
        config: databaseConfig,
        sql,
      });
    const summary = await runAliExpressFlightControllerImport({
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

    console.info(JSON.stringify(createSafeAliExpressFlightControllerImportSummary(summary), null, 2));
  } finally {
    await sql.end({ timeout: 5 });
  }
}

main().catch((error: unknown) => {
  console.error(JSON.stringify(safeCliError(error), null, 2));
  process.exitCode = 1;
});
