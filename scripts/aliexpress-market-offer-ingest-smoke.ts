import { describe, expect, it } from "vitest";
import postgres, { type Sql, type TransactionSql } from "postgres";
import { loadAliExpressConfig } from "../src/server/aliexpress/aliexpress-config";
import { createAliExpressClient } from "../src/server/aliexpress/aliexpress-client";
import {
  isLocalProductIngestionDatabase,
  loadProductIngestionDatabaseConfig,
} from "../src/server/product-ingestion/database-config";
import {
  createPostgresAliExpressMarketOfferIngestionTransactionRepository,
  isAliExpressMarketOfferIngestionSmokeEnabled,
  runAliExpressMarketOfferIngestionBatch,
} from "../src/server/aliexpress-market-offer-ingestion";
import {
  createPostgresProviderMarketOfferTransactionRepository,
} from "../src/server/provider-market-offers";

type CountRow = {
  offer_count: number;
  observation_count: number;
};

type CountExecutor = Sql | TransactionSql;

type SmokeSummary = {
  candidateCount: number;
  marketCount: number;
  attemptedDetailCount: number;
  recordedObservationCount: number;
  createdOfferCount: number;
  changedOfferCount: number;
  rolledBack: true;
  offerCountBefore: number;
  observationCountBefore: number;
  offerCountInsideTransaction: number;
  observationCountInsideTransaction: number;
};

class SmokeRollback extends Error {
  constructor() {
    super("AliExpress market offer ingest smoke rollback.");
    this.name = "SmokeRollback";
  }
}

async function readMarketOfferCounts(executor: CountExecutor) {
  const rows = (await executor`
    select
      (select count(*)::int from private.provider_product_market_offers) as offer_count,
      (
        select count(*)::int
        from private.provider_product_market_offer_observations
      ) as observation_count
  `) as CountRow[];
  const row = rows[0];

  if (!row) {
    throw new Error("AliExpress market offer ingest smoke count failed.");
  }

  return row;
}

describe("AliExpress market offer ingestion smoke test", () => {
  it("runs only when explicitly enabled", async () => {
    if (!isAliExpressMarketOfferIngestionSmokeEnabled(process.env)) {
      console.info(
        "AliExpress market offer ingestion smoke skipped: set ALIEXPRESS_MARKET_OFFER_INGEST_SMOKE=1 and ALIEXPRESS_MARKET_OFFER_INGEST_ALLOW_DB_WRITE=1.",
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
    let summary: SmokeSummary | null = null;

    try {
      const before = await readMarketOfferCounts(sql);

      try {
        await sql.begin(async (transaction) => {
          const ingestionRepository =
            createPostgresAliExpressMarketOfferIngestionTransactionRepository({
              transaction,
            });
          const marketOfferRepository =
            createPostgresProviderMarketOfferTransactionRepository({
              transaction,
            });
          const result = await runAliExpressMarketOfferIngestionBatch({
            ingestionRepository,
            marketOfferRepository,
            client,
            input: {
              markets: ["FR"],
              providerProductLimit: 3,
              approvedOnly: false,
            },
            clock: {
              now: () => new Date(),
            },
          });

          if (result.candidateCount < 1) {
            throw new Error(
              "AliExpress market offer ingestion smoke found no local candidate.",
            );
          }

          if (result.recordedObservationCount < 1) {
            throw new Error(
              "AliExpress market offer ingestion smoke recorded no observation.",
            );
          }

          const insideTransaction = await readMarketOfferCounts(transaction);
          const observationCountDelta =
            insideTransaction.observation_count - before.observation_count;

          expect(insideTransaction.offer_count).toBeGreaterThanOrEqual(
            before.offer_count,
          );
          expect(insideTransaction.observation_count).toBeGreaterThan(
            before.observation_count,
          );
          expect(observationCountDelta).toBeGreaterThanOrEqual(
            result.recordedObservationCount,
          );

          summary = {
            candidateCount: result.candidateCount,
            marketCount: result.marketCount,
            attemptedDetailCount: result.attemptedDetailCount,
            recordedObservationCount: result.recordedObservationCount,
            createdOfferCount: result.createdOfferCount,
            changedOfferCount: result.changedOfferCount,
            rolledBack: true,
            offerCountBefore: before.offer_count,
            observationCountBefore: before.observation_count,
            offerCountInsideTransaction: insideTransaction.offer_count,
            observationCountInsideTransaction:
              insideTransaction.observation_count,
          };

          throw new SmokeRollback();
        });
      } catch (error) {
        if (!(error instanceof SmokeRollback)) {
          throw error;
        }
      }

      const after = await readMarketOfferCounts(sql);

      expect(after.offer_count).toBe(before.offer_count);
      expect(after.observation_count).toBe(before.observation_count);

      console.info(
        JSON.stringify(
          {
            ...(summary ?? {
              candidateCount: 0,
              marketCount: 0,
              attemptedDetailCount: 0,
              recordedObservationCount: 0,
              createdOfferCount: 0,
              changedOfferCount: 0,
              rolledBack: true,
              offerCountBefore: before.offer_count,
              observationCountBefore: before.observation_count,
              offerCountInsideTransaction: before.offer_count,
              observationCountInsideTransaction: before.observation_count,
            }),
            offerCountAfter: after.offer_count,
            observationCountAfter: after.observation_count,
          },
          null,
          2,
        ),
      );
    } finally {
      await sql.end({ timeout: 5 });
    }
  });
});
