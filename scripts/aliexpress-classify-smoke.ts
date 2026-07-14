import { describe, it } from "vitest";
import postgres from "postgres";
import {
  isLocalProductIngestionDatabase,
  loadProductIngestionDatabaseConfig,
} from "../src/server/product-ingestion/database-config";
import { createPostgresProductClassificationRepository } from "../src/server/product-classification/postgres-product-classification-repository";
import { runProductClassificationBatch } from "../src/server/product-classification/product-classification";

describe("AliExpress classification smoke test", () => {
  it("runs only when explicitly enabled", async () => {
    if (process.env.ALIEXPRESS_CLASSIFY_ALLOW_DB_WRITE !== "1") {
      console.info(
        "AliExpress classification smoke skipped: set ALIEXPRESS_CLASSIFY_ALLOW_DB_WRITE=1.",
      );
      return;
    }

    const limit = Number(process.env.ALIEXPRESS_CLASSIFY_LIMIT ?? "20");

    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      throw new Error("ALIEXPRESS_CLASSIFY_LIMIT must be an integer from 1 to 100.");
    }

    const dbConfig = loadProductIngestionDatabaseConfig(process.env);

    if (
      !isLocalProductIngestionDatabase(dbConfig) &&
      process.env.ALIEXPRESS_CLASSIFY_ALLOW_REMOTE_DB !== "1"
    ) {
      throw new Error(
        "Remote classification DB refused. Set ALIEXPRESS_CLASSIFY_ALLOW_REMOTE_DB=1 explicitly.",
      );
    }

    const sql = postgres(dbConfig.databaseUrl, { max: 1 });

    try {
      const repository = createPostgresProductClassificationRepository({
        config: dbConfig,
        sql,
      });
      const summary = await runProductClassificationBatch({
        repository,
        limit,
      });

      console.info({
        processedCount: summary.processedCount,
        classifiedCount: summary.classifiedCount,
        unknownCount: summary.unknownCount,
        highConfidenceCount: summary.highConfidenceCount,
        mediumConfidenceCount: summary.mediumConfidenceCount,
        lowConfidenceCount: summary.lowConfidenceCount,
      });
    } finally {
      await sql.end({ timeout: 5 });
    }
  });
});
