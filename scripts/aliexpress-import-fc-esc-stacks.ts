import postgres from "postgres";
import { createAliExpressClient } from "../src/server/aliexpress/aliexpress-client";
import { loadAliExpressConfig } from "../src/server/aliexpress/aliexpress-config";
import { AliExpressError } from "../src/server/aliexpress/aliexpress-errors";
import { AliExpressCategoryImportError } from "../src/server/aliexpress-category-ingestion/aliexpress-category-ingestion";
import { createPostgresAliExpressCategoryImportLookupRepository } from "../src/server/aliexpress-category-ingestion/postgres-aliexpress-category-import-lookup-repository";
import {
  assertLocalAliExpressFcEscStackImportDatabase,
  createSafeAliExpressFcEscStackImportSummary,
  runAliExpressFcEscStackImport,
} from "../src/server/aliexpress-fc-esc-stack-ingestion/aliexpress-fc-esc-stack-ingestion";
import { parseAliExpressFcEscStackImportCliArgs } from "../src/server/aliexpress-fc-esc-stack-ingestion/aliexpress-fc-esc-stack-import-cli";
import { createPostgresProductClassificationRepository } from "../src/server/product-classification/postgres-product-classification-repository";
import { createAliExpressProductIngestionSource } from "../src/server/product-ingestion/aliexpress-product-ingestion-source";
import { loadProductIngestionDatabaseConfig } from "../src/server/product-ingestion/database-config";
import { ProductIngestionError } from "../src/server/product-ingestion/product-ingestion-errors";
import { createPostgresProductIngestionRepository } from "../src/server/product-ingestion/postgres-product-ingestion-repository";
import { createPostgresProductSpecExtractionRepository } from "../src/server/product-spec-extraction/postgres-product-spec-repository";
import { createPostgresProviderMarketOfferRepository } from "../src/server/provider-market-offers/postgres-provider-market-offer-repository";

for (const path of [".env.local", ".env"]) {
  try { process.loadEnvFile(path); } catch (error) {
    const code = error && typeof error === "object" && "code" in error ? String(error.code) : "";
    if (code !== "ENOENT") throw error;
  }
}

async function main() {
  const options = parseAliExpressFcEscStackImportCliArgs(process.argv.slice(2));
  const client = createAliExpressClient({ config: loadAliExpressConfig(process.env) });
  const source = createAliExpressProductIngestionSource({ client });
  const config = loadProductIngestionDatabaseConfig(process.env);
  assertLocalAliExpressFcEscStackImportDatabase(config);
  const sql = postgres(config.databaseUrl, { max: 1 });
  try {
    const summary = await runAliExpressFcEscStackImport({
      source,
      lookupRepository: createPostgresAliExpressCategoryImportLookupRepository({ config, sql }),
      repositories: options.execute ? {
        productIngestion: createPostgresProductIngestionRepository({ config, sql }),
        classification: createPostgresProductClassificationRepository({ config, sql }),
        specExtraction: createPostgresProductSpecExtractionRepository({ config, sql }),
        marketOffer: createPostgresProviderMarketOfferRepository({ config, sql }),
      } : undefined,
      input: { query: options.query, limit: options.limit, market: options.market, dryRun: options.dryRun },
    });
    console.info(JSON.stringify(createSafeAliExpressFcEscStackImportSummary(summary), null, 2));
  } finally { await sql.end({ timeout: 5 }); }
}

main().catch((error: unknown) => {
  const safe = error instanceof AliExpressError ? error.toSafeDetails() :
    error instanceof AliExpressCategoryImportError || error instanceof ProductIngestionError ? { code: error.code, message: error.message } :
    { code: "unexpected-error", message: "Import FC + ESC Stack AliExpress impossible." };
  console.error(JSON.stringify({ ok: false, error: safe }, null, 2));
  process.exitCode = 1;
});
