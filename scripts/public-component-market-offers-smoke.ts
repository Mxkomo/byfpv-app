import { describe, expect, it } from "vitest";
import postgres, { type Sql } from "postgres";
import {
  getMarketCurrencyCode,
} from "../src/lib/market/market-currency";
import {
  isLocalProductIngestionDatabase,
  loadProductIngestionDatabaseConfig,
} from "../src/server/product-ingestion/database-config";
import {
  arePublicComponentMarketOffersSorted,
  loadPublicComponentMarketOffers,
} from "../src/server/public-component-market-offers";
import { createPostgresPublicComponentMarketOffersRepository } from "../src/server/public-component-market-offers/postgres-public-component-market-offers-repository";
import {
  PUBLIC_COMPONENT_MARKET_OFFERS_SMOKE_USES_REMOTE_DB,
  isPublicComponentMarketOffersSmokeEnabled,
} from "../src/server/public-component-market-offers/public-component-market-offers-smoke";

type CandidateRow = {
  public_component_id: string;
};

type SmokeSummary = {
  componentFound: boolean;
  market: "FR";
  expectedCurrency: string;
  linkedPublishedProviderProductCount: number;
  offerCount: number;
  allOffersMatchMarket: boolean;
  allOffersMatchCurrency: boolean;
  sortedDeterministically: boolean;
  readOnly: true;
  remoteDbAllowed: false;
};

async function findPublishedPublicComponent(sql: Sql) {
  const rows = (await sql`
    select component.id as public_component_id
    from public.components component
    join private.provider_product_publications publication
      on publication.public_component_id = component.id
    where publication.publication_status = 'published'
    order by component.created_at asc, component.id asc
    limit 1
  `) as CandidateRow[];

  return rows[0]?.public_component_id ?? null;
}

describe("public component market offers smoke test", () => {
  it("runs only when explicitly enabled", async () => {
    if (!isPublicComponentMarketOffersSmokeEnabled(process.env)) {
      console.info(
        "Public component market offers smoke skipped: set PUBLIC_COMPONENT_MARKET_OFFERS_SMOKE_ALLOW_DB_READ=1.",
      );
      return;
    }

    expect(PUBLIC_COMPONENT_MARKET_OFFERS_SMOKE_USES_REMOTE_DB).toBe(false);

    const dbConfig = loadProductIngestionDatabaseConfig(process.env);

    if (!isLocalProductIngestionDatabase(dbConfig)) {
      throw new Error("Remote public component market offers DB refused.");
    }

    const sql = postgres(dbConfig.databaseUrl, { max: 1 });

    try {
      const publicComponentId = await findPublishedPublicComponent(sql);

      if (!publicComponentId) {
        const summary: SmokeSummary = {
          componentFound: false,
          market: "FR",
          expectedCurrency: getMarketCurrencyCode("FR"),
          linkedPublishedProviderProductCount: 0,
          offerCount: 0,
          allOffersMatchMarket: true,
          allOffersMatchCurrency: true,
          sortedDeterministically: true,
          readOnly: true,
          remoteDbAllowed: PUBLIC_COMPONENT_MARKET_OFFERS_SMOKE_USES_REMOTE_DB,
        };

        console.info(JSON.stringify(summary, null, 2));
        throw new Error(
          "Public component market offers smoke requires a published public component.",
        );
      }

      const repository = createPostgresPublicComponentMarketOffersRepository({
        config: dbConfig,
        sql,
      });
      const result = await loadPublicComponentMarketOffers({
        repository,
        input: {
          publicComponentId,
          market: "FR",
        },
      });
      const expectedCurrency = getMarketCurrencyCode("FR");
      const summary: SmokeSummary = {
        componentFound: true,
        market: "FR",
        expectedCurrency,
        linkedPublishedProviderProductCount:
          result.linkedPublishedProviderProductCount,
        offerCount: result.offers.length,
        allOffersMatchMarket: result.offers.every((offer) => offer.market === "FR"),
        allOffersMatchCurrency: result.offers.every(
          (offer) => offer.currency === expectedCurrency,
        ),
        sortedDeterministically: arePublicComponentMarketOffersSorted(
          result.offers,
        ),
        readOnly: true,
        remoteDbAllowed: PUBLIC_COMPONENT_MARKET_OFFERS_SMOKE_USES_REMOTE_DB,
      };

      expect(summary.componentFound).toBe(true);
      expect(summary.allOffersMatchMarket).toBe(true);
      expect(summary.allOffersMatchCurrency).toBe(true);
      expect(summary.sortedDeterministically).toBe(true);
      expect(summary.remoteDbAllowed).toBe(false);

      console.info(JSON.stringify(summary, null, 2));
    } finally {
      await sql.end({ timeout: 5 });
    }
  });
});
