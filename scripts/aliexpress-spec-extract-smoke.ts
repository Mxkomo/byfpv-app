import { describe, it } from "vitest";
import postgres from "postgres";
import {
  isLocalProductIngestionDatabase,
  loadProductIngestionDatabaseConfig,
} from "../src/server/product-ingestion/database-config";
import { createPostgresProductSpecExtractionRepository } from "../src/server/product-spec-extraction/postgres-product-spec-repository";
import { runProductSpecExtractionBatch } from "../src/server/product-spec-extraction/product-spec-extraction";

describe("AliExpress spec extraction smoke test", () => {
  it("runs only when explicitly enabled", async () => {
    if (process.env.ALIEXPRESS_SPEC_EXTRACT_ALLOW_DB_WRITE !== "1") {
      console.info(
        "AliExpress spec extraction smoke skipped: set ALIEXPRESS_SPEC_EXTRACT_ALLOW_DB_WRITE=1.",
      );
      return;
    }

    const limit = Number(process.env.ALIEXPRESS_SPEC_EXTRACT_LIMIT ?? "20");

    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      throw new Error(
        "ALIEXPRESS_SPEC_EXTRACT_LIMIT must be an integer from 1 to 100.",
      );
    }

    const dbConfig = loadProductIngestionDatabaseConfig(process.env);

    if (
      !isLocalProductIngestionDatabase(dbConfig) &&
      process.env.ALIEXPRESS_SPEC_EXTRACT_ALLOW_REMOTE_DB !== "1"
    ) {
      throw new Error(
        "Remote spec extraction DB refused. Set ALIEXPRESS_SPEC_EXTRACT_ALLOW_REMOTE_DB=1 explicitly.",
      );
    }

    const sql = postgres(dbConfig.databaseUrl, { max: 1 });

    try {
      const repository = createPostgresProductSpecExtractionRepository({
        config: dbConfig,
        sql,
      });
      const summary = await runProductSpecExtractionBatch({
        repository,
        limit,
      });

      console.info({
        processedCount: summary.processedCount,
        extractedProductCount: summary.extractedProductCount,
        emptyExtractionCount: summary.emptyExtractionCount,
        extractedSpecCount: summary.extractedSpecCount,
        skippedUnsupportedCategoryCount: summary.skippedUnsupportedCategoryCount,
      });
    } finally {
      await sql.end({ timeout: 5 });
    }
  });
});
