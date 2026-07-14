import { describe, it } from "vitest";
import postgres from "postgres";
import { createAliExpressClient } from "../src/server/aliexpress/aliexpress-client";
import { loadAliExpressConfig } from "../src/server/aliexpress/aliexpress-config";
import {
  createAliExpressProductIngestionSource,
} from "../src/server/product-ingestion/aliexpress-product-ingestion-source";
import {
  isLocalProductIngestionDatabase,
  loadProductIngestionDatabaseConfig,
} from "../src/server/product-ingestion/database-config";
import { createPostgresProductIngestionRepository } from "../src/server/product-ingestion/postgres-product-ingestion-repository";
import { runProductIngestion } from "../src/server/product-ingestion/product-ingestion";

describe("AliExpress ingestion smoke test", () => {
  it("runs only when explicitly enabled", async () => {
    if (
      process.env.ALIEXPRESS_LIVE_INGEST !== "1" ||
      process.env.ALIEXPRESS_INGEST_ALLOW_DB_WRITE !== "1"
    ) {
      console.info(
        "AliExpress ingestion smoke skipped: set ALIEXPRESS_LIVE_INGEST=1 and ALIEXPRESS_INGEST_ALLOW_DB_WRITE=1.",
      );
      return;
    }

    const query = process.env.ALIEXPRESS_INGEST_QUERY?.trim();
    const limit = Number(process.env.ALIEXPRESS_INGEST_LIMIT ?? "5");

    if (!query) {
      throw new Error("ALIEXPRESS_INGEST_QUERY is required.");
    }

    if (!Number.isInteger(limit) || limit < 1 || limit > 10) {
      throw new Error("ALIEXPRESS_INGEST_LIMIT must be an integer from 1 to 10.");
    }

    const dbConfig = loadProductIngestionDatabaseConfig(process.env);

    if (
      !isLocalProductIngestionDatabase(dbConfig) &&
      process.env.ALIEXPRESS_INGEST_ALLOW_REMOTE_DB !== "1"
    ) {
      throw new Error(
        "Remote ingestion DB refused. Set ALIEXPRESS_INGEST_ALLOW_REMOTE_DB=1 explicitly.",
      );
    }

    const aliExpressConfig = loadAliExpressConfig(process.env);
    const client = createAliExpressClient({ config: aliExpressConfig });
    const source = createAliExpressProductIngestionSource({ client });
    const sql = postgres(dbConfig.databaseUrl, { max: 1 });

    try {
      const repository = createPostgresProductIngestionRepository({
        config: dbConfig,
        sql,
      });
      const summary = await runProductIngestion({
        source,
        repository,
        input: {
          keywords: query,
          limit,
        },
      });

      console.info({
        runId: summary.runId,
        provider: summary.provider,
        sourceQuery: summary.sourceQuery,
        fetchedCount: summary.fetchedCount,
        uniqueProductCount: summary.uniqueProductCount,
        storedCount: summary.storedCount,
        missingAffiliateLinkCount: summary.missingAffiliateLinkCount,
      });
    } finally {
      await sql.end({ timeout: 5 });
    }
  });
});
