import { describe, it } from "vitest";
import postgres, { type Sql } from "postgres";
import { createAliExpressClient } from "../src/server/aliexpress/aliexpress-client";
import { loadAliExpressConfig } from "../src/server/aliexpress/aliexpress-config";
import {
  assertAliExpressMarketOfferPersistentRunnerSucceeded,
  createAliExpressMarketOfferPersistentRunnerSummary,
  createPostgresAliExpressMarketOfferIngestionRepository,
  parseAliExpressMarketOfferPersistentRunnerConfig,
  runAliExpressMarketOfferIngestionBatch,
  type ProviderMarketOfferCountSnapshot,
} from "../src/server/aliexpress-market-offer-ingestion";
import {
  isLocalProductIngestionDatabase,
  loadProductIngestionDatabaseConfig,
} from "../src/server/product-ingestion/database-config";
import {
  createPostgresProviderMarketOfferRepository,
} from "../src/server/provider-market-offers";

type CountRow = {
  offer_count: number;
  observation_count: number;
};

async function readMarketOfferCounts(
  sql: Sql,
): Promise<ProviderMarketOfferCountSnapshot> {
  const rows = (await sql`
    select
      (select count(*)::int from private.provider_product_market_offers) as offer_count,
      (
        select count(*)::int
        from private.provider_product_market_offer_observations
      ) as observation_count
  `) as CountRow[];
  const row = rows[0];

  if (!row) {
    throw new Error("AliExpress market offer ingest count failed.");
  }

  return {
    offerCount: row.offer_count,
    observationCount: row.observation_count,
  };
}

describe("AliExpress market offer persistent ingestion runner", () => {
  it("runs only when explicitly enabled", async () => {
    const runnerConfig = parseAliExpressMarketOfferPersistentRunnerConfig(
      process.env,
    );

    if (!runnerConfig.enabled) {
      console.info(
        "AliExpress market offer persistent ingestion disabled: set ALIEXPRESS_MARKET_OFFER_INGEST_RUN=1.",
      );
      return;
    }

    const dbConfig = loadProductIngestionDatabaseConfig(process.env);

    if (!isLocalProductIngestionDatabase(dbConfig)) {
      throw new Error("Remote AliExpress market offer ingestion DB refused.");
    }

    const aliexpressConfig = loadAliExpressConfig(process.env);
    const client = createAliExpressClient({ config: aliexpressConfig });
    const sql = postgres(dbConfig.databaseUrl, { max: 1 });

    try {
      const ingestionRepository =
        createPostgresAliExpressMarketOfferIngestionRepository({
          config: dbConfig,
          sql,
        });
      const marketOfferRepository = createPostgresProviderMarketOfferRepository({
        config: dbConfig,
        sql,
      });
      const before = await readMarketOfferCounts(sql);
      const summary = await runAliExpressMarketOfferIngestionBatch({
        ingestionRepository,
        marketOfferRepository,
        client,
        input: {
          markets: runnerConfig.markets,
          providerProductLimit: runnerConfig.providerProductLimit,
          approvedOnly: runnerConfig.approvedOnly,
        },
      });
      const after = await readMarketOfferCounts(sql);

      assertAliExpressMarketOfferPersistentRunnerSucceeded(summary);

      console.info(
        JSON.stringify(
          createAliExpressMarketOfferPersistentRunnerSummary({
            config: runnerConfig,
            summary,
            before,
            after,
          }),
          null,
          2,
        ),
      );
    } finally {
      await sql.end({ timeout: 5 });
    }
  });
});
