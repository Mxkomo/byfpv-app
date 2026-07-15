import { describe, expect, it } from "vitest";
import { AliExpressMarketOfferIngestionError } from "./aliexpress-market-offer-ingestion-errors";
import {
  ALIEXPRESS_MARKET_OFFER_PERSISTENT_RUNNER_USES_REMOTE_DB,
  assertAliExpressMarketOfferPersistentRunnerSucceeded,
  createAliExpressMarketOfferPersistentRunnerSummary,
  parseAliExpressMarketOfferPersistentRunnerConfig,
} from "./aliexpress-market-offer-persistent-runner";
import type {
  AliExpressMarketOfferIngestionSummary,
} from "./aliexpress-market-offer-ingestion-types";

function enabledEnvironment(
  overrides: Record<string, string | undefined> = {},
) {
  return {
    ALIEXPRESS_MARKET_OFFER_INGEST_RUN: "1",
    ALIEXPRESS_MARKET_OFFER_INGEST_ALLOW_DB_WRITE: "1",
    ALIEXPRESS_MARKET_OFFER_INGEST_MARKETS: "FR",
    ALIEXPRESS_MARKET_OFFER_INGEST_LIMIT: "3",
    ...overrides,
  };
}

function summary(
  overrides: Partial<AliExpressMarketOfferIngestionSummary> = {},
): AliExpressMarketOfferIngestionSummary {
  return {
    candidateCount: 1,
    marketCount: 1,
    attemptedDetailCount: 1,
    detailSuccessCount: 1,
    detailFailureCount: 0,
    productIdMismatchCount: 0,
    missingPriceCount: 0,
    currencyMismatchCount: 0,
    eligibleOfferCount: 1,
    affiliateLinkRequestedCount: 1,
    affiliateLinkResolvedCount: 1,
    affiliateLinkFailureCount: 0,
    recordedObservationCount: 1,
    createdOfferCount: 1,
    changedOfferCount: 1,
    unchangedOfferCount: 0,
    persistenceFailureCount: 0,
    ...overrides,
  };
}

describe("AliExpress market offer persistent runner activation and safety", () => {
  it("is disabled without RUN", () => {
    expect(parseAliExpressMarketOfferPersistentRunnerConfig({}).enabled).toBe(
      false,
    );
  });

  it("rejects RUN=1 without DB write permission", () => {
    expect(() =>
      parseAliExpressMarketOfferPersistentRunnerConfig({
        ALIEXPRESS_MARKET_OFFER_INGEST_RUN: "1",
      }),
    ).toThrow(AliExpressMarketOfferIngestionError);
  });

  it("accepts RUN and DB write permission", () => {
    expect(
      parseAliExpressMarketOfferPersistentRunnerConfig(enabledEnvironment())
        .enabled,
    ).toBe(true);
  });

  it("declares no remote DB capability", () => {
    expect(ALIEXPRESS_MARKET_OFFER_PERSISTENT_RUNNER_USES_REMOTE_DB).toBe(false);
  });

  it("does not require DB config in the pure parser", () => {
    const config = parseAliExpressMarketOfferPersistentRunnerConfig(
      enabledEnvironment(),
    );

    expect(JSON.stringify(config)).not.toContain("DATABASE_URL");
  });

  it("does not expose secrets in the parsed config", () => {
    const config = parseAliExpressMarketOfferPersistentRunnerConfig(
      enabledEnvironment({
        ALIEXPRESS_APP_SECRET: "secret",
        ALIEXPRESS_TRACKING_ID: "tracking",
      }),
    );
    const serialized = JSON.stringify(config);

    expect(serialized).not.toContain("secret");
    expect(serialized).not.toContain("tracking");
  });
});

describe("AliExpress market offer persistent runner market parsing", () => {
  it("accepts FR", () => {
    expect(
      parseAliExpressMarketOfferPersistentRunnerConfig(enabledEnvironment())
        .markets,
    ).toEqual(["FR"]);
  });

  it("accepts FR and PL", () => {
    expect(
      parseAliExpressMarketOfferPersistentRunnerConfig(
        enabledEnvironment({ ALIEXPRESS_MARKET_OFFER_INGEST_MARKETS: "FR,PL" }),
      ).markets,
    ).toEqual(["FR", "PL"]);
  });

  it("trims spaces", () => {
    expect(
      parseAliExpressMarketOfferPersistentRunnerConfig(
        enabledEnvironment({ ALIEXPRESS_MARKET_OFFER_INGEST_MARKETS: " FR , PL " }),
      ).markets,
    ).toEqual(["FR", "PL"]);
  });

  it("deduplicates duplicate markets", () => {
    expect(
      parseAliExpressMarketOfferPersistentRunnerConfig(
        enabledEnvironment({ ALIEXPRESS_MARKET_OFFER_INGEST_MARKETS: "FR,FR" }),
      ).markets,
    ).toEqual(["FR"]);
  });

  it("orders markets canonically", () => {
    expect(
      parseAliExpressMarketOfferPersistentRunnerConfig(
        enabledEnvironment({ ALIEXPRESS_MARKET_OFFER_INGEST_MARKETS: "PL,FR,DE" }),
      ).markets,
    ).toEqual(["FR", "DE", "PL"]);
  });

  it("rejects invalid markets", () => {
    expect(() =>
      parseAliExpressMarketOfferPersistentRunnerConfig(
        enabledEnvironment({ ALIEXPRESS_MARKET_OFFER_INGEST_MARKETS: "FR,US" }),
      ),
    ).toThrow(AliExpressMarketOfferIngestionError);
  });
});

describe("AliExpress market offer persistent runner limit and approvedOnly parsing", () => {
  it("accepts limit 1", () => {
    expect(
      parseAliExpressMarketOfferPersistentRunnerConfig(
        enabledEnvironment({ ALIEXPRESS_MARKET_OFFER_INGEST_LIMIT: "1" }),
      ).providerProductLimit,
    ).toBe(1);
  });

  it("accepts limit 50", () => {
    expect(
      parseAliExpressMarketOfferPersistentRunnerConfig(
        enabledEnvironment({ ALIEXPRESS_MARKET_OFFER_INGEST_LIMIT: "50" }),
      ).providerProductLimit,
    ).toBe(50);
  });

  it("rejects limit 0", () => {
    expect(() =>
      parseAliExpressMarketOfferPersistentRunnerConfig(
        enabledEnvironment({ ALIEXPRESS_MARKET_OFFER_INGEST_LIMIT: "0" }),
      ),
    ).toThrow(AliExpressMarketOfferIngestionError);
  });

  it("rejects permissive integer strings", () => {
    expect(() =>
      parseAliExpressMarketOfferPersistentRunnerConfig(
        enabledEnvironment({ ALIEXPRESS_MARKET_OFFER_INGEST_LIMIT: "3abc" }),
      ),
    ).toThrow(AliExpressMarketOfferIngestionError);
  });

  it("defaults approvedOnly to true", () => {
    expect(
      parseAliExpressMarketOfferPersistentRunnerConfig(enabledEnvironment())
        .approvedOnly,
    ).toBe(true);
  });

  it("parses approvedOnly 0 as false", () => {
    expect(
      parseAliExpressMarketOfferPersistentRunnerConfig(
        enabledEnvironment({ ALIEXPRESS_MARKET_OFFER_INGEST_APPROVED_ONLY: "0" }),
      ).approvedOnly,
    ).toBe(false);
  });
});

describe("AliExpress market offer persistent runner summary and success", () => {
  it("passes normalized configuration to the runner summary", () => {
    const config = parseAliExpressMarketOfferPersistentRunnerConfig(
      enabledEnvironment({
        ALIEXPRESS_MARKET_OFFER_INGEST_MARKETS: "PL,FR",
        ALIEXPRESS_MARKET_OFFER_INGEST_APPROVED_ONLY: "0",
      }),
    );

    if (!config.enabled) {
      throw new Error("expected enabled config");
    }

    expect(
      createAliExpressMarketOfferPersistentRunnerSummary({
        config,
        summary: summary(),
        before: { offerCount: 1, observationCount: 2 },
        after: { offerCount: 2, observationCount: 3 },
      }),
    ).toMatchObject({
      markets: ["FR", "PL"],
      providerProductLimit: 3,
      approvedOnly: false,
    });
  });

  it("treats zero candidates as a safe failure", () => {
    expect(() =>
      assertAliExpressMarketOfferPersistentRunnerSucceeded(
        summary({ candidateCount: 0 }),
      ),
    ).toThrow(AliExpressMarketOfferIngestionError);
  });

  it("accepts creation as success", () => {
    expect(() =>
      assertAliExpressMarketOfferPersistentRunnerSucceeded(
        summary({ createdOfferCount: 1, recordedObservationCount: 1 }),
      ),
    ).not.toThrow();
  });

  it("accepts a changed offer as success", () => {
    expect(() =>
      assertAliExpressMarketOfferPersistentRunnerSucceeded(
        summary({
          createdOfferCount: 0,
          changedOfferCount: 1,
          recordedObservationCount: 1,
        }),
      ),
    ).not.toThrow();
  });

  it("accepts idempotent unchanged offers as success", () => {
    expect(() =>
      assertAliExpressMarketOfferPersistentRunnerSucceeded(
        summary({
          recordedObservationCount: 0,
          createdOfferCount: 0,
          changedOfferCount: 0,
          unchangedOfferCount: 1,
        }),
      ),
    ).not.toThrow();
  });

  it("keeps the safe summary free from secrets and raw payloads", () => {
    const config = parseAliExpressMarketOfferPersistentRunnerConfig(
      enabledEnvironment(),
    );

    if (!config.enabled) {
      throw new Error("expected enabled config");
    }

    const serialized = JSON.stringify(
      createAliExpressMarketOfferPersistentRunnerSummary({
        config,
        summary: summary(),
        before: { offerCount: 1, observationCount: 2 },
        after: { offerCount: 2, observationCount: 3 },
      }),
    );

    expect(serialized).not.toContain("DATABASE_URL");
    expect(serialized).not.toContain("app_secret");
    expect(serialized).not.toContain("tracking_id");
    expect(serialized).not.toContain("rawPayload");
  });
});
