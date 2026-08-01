import { describe, expect, it } from "vitest";
import postgres from "postgres";
import {
  isLocalProductIngestionDatabase,
  loadProductIngestionDatabaseConfig,
} from "../src/server/product-ingestion/database-config";
import {
  createPostgresProviderMarketOfferTransactionRepository,
  getCurrentProviderMarketOffer,
  getProviderMarketOfferHistory,
  recordProviderMarketOfferObservation,
} from "../src/server/provider-market-offers";
import type {
  ProviderMarketOfferAvailabilityStatus,
  ProviderMarketOfferPrice,
} from "../src/server/provider-market-offers";

type ProductRow = {
  id: string;
};

type SmokeSummary = {
  productFound: boolean;
  countryCode: "PL";
  firstChanged: boolean | null;
  idempotentChanged: boolean | null;
  secondChanged: boolean | null;
  historyCount: number;
  rolledBack: boolean;
};

type SmokeState = {
  availabilityStatus: ProviderMarketOfferAvailabilityStatus;
  price: ProviderMarketOfferPrice | null;
  productUrl: string | null;
  affiliateUrl: string | null;
  sourceSnapshotId: string | null;
};

function toSmokeState({
  availabilityStatus,
  price,
  productUrl,
  affiliateUrl,
  sourceSnapshotId,
}: SmokeState): SmokeState {
  return {
    availabilityStatus,
    price: price ? { ...price } : null,
    productUrl,
    affiliateUrl,
    sourceSnapshotId,
  };
}

function chooseFirstState(initialState: SmokeState | null): SmokeState {
  const candidate: SmokeState = {
    availabilityStatus: "available",
    price: {
      amount: "1.00",
      currency: "EUR",
    },
    productUrl: "https://example.invalid/provider-market-offer-smoke",
    affiliateUrl: null,
    sourceSnapshotId: null,
  };

  if (
    initialState?.availabilityStatus === candidate.availabilityStatus &&
    initialState.price?.amount === candidate.price?.amount &&
    initialState.price?.currency === candidate.price?.currency &&
    initialState.productUrl === candidate.productUrl &&
    initialState.affiliateUrl === candidate.affiliateUrl &&
    initialState.sourceSnapshotId === candidate.sourceSnapshotId
  ) {
    return {
      ...candidate,
      price: {
        amount: "2.00",
        currency: "EUR",
      },
    };
  }

  return candidate;
}

class SmokeRollback extends Error {
  constructor() {
    super("Provider market offers smoke rollback.");
    this.name = "SmokeRollback";
  }
}

describe("provider market offers smoke test", () => {
  it("runs only when explicitly enabled", async () => {
    if (process.env.PROVIDER_MARKET_OFFERS_ALLOW_DB_WRITE !== "1") {
      console.info(
        "Provider market offers smoke skipped: set PROVIDER_MARKET_OFFERS_ALLOW_DB_WRITE=1.",
      );
      return;
    }

    const dbConfig = loadProductIngestionDatabaseConfig(process.env);

    if (!isLocalProductIngestionDatabase(dbConfig)) {
      throw new Error("Remote provider market offers DB refused.");
    }

    const sql = postgres(dbConfig.databaseUrl, { max: 1 });
    let summary: SmokeSummary | null = null;

    try {
      await sql.begin(async (transaction) => {
        const repository = createPostgresProviderMarketOfferTransactionRepository({
          transaction,
        });
        const productRows = (await transaction`
          select id
          from private.provider_products
          order by created_at asc, id asc
          limit 1
        `) as ProductRow[];
        const product = productRows[0] ?? null;

        if (!product) {
          summary = {
            productFound: false,
            countryCode: "PL",
            firstChanged: null,
            idempotentChanged: null,
            secondChanged: null,
            historyCount: 0,
            rolledBack: true,
          };
          throw new SmokeRollback();
        }

        const initialOffer = await getCurrentProviderMarketOffer({
          repository,
          providerProductId: product.id,
          countryCode: "PL",
          target: { scope: "listing", providerVariantId: null },
        });
        const initialState = initialOffer ? toSmokeState(initialOffer) : null;
        const firstState = chooseFirstState(initialState);
        const baseTime = new Date(
          Math.max(
            Date.now(),
            (initialOffer?.currentObservedAt.getTime() ?? 0) + 1000,
          ),
        );
        const first = await recordProviderMarketOfferObservation({
          repository,
          input: {
            providerProductId: product.id,
            countryCode: "PL",
            scope: "listing",
            providerVariantId: null,
            observedAt: baseTime,
            ...firstState,
          },
        });

        expect(first.changed).toBe(true);

        const current = await getCurrentProviderMarketOffer({
          repository,
          providerProductId: product.id,
          countryCode: "PL",
          target: { scope: "listing", providerVariantId: null },
        });

        expect(current?.contentHash).toBe(first.offer.contentHash);

        const idempotent = await recordProviderMarketOfferObservation({
          repository,
          input: {
            providerProductId: product.id,
            countryCode: "PL",
            scope: "listing",
            providerVariantId: null,
            observedAt: new Date(baseTime.getTime() + 1000),
            ...firstState,
          },
        });

        expect(idempotent.changed).toBe(false);
        expect(idempotent.observationId).toBeNull();

        const second = await recordProviderMarketOfferObservation({
          repository,
          input: {
            providerProductId: product.id,
            countryCode: "PL",
            scope: "listing",
            providerVariantId: null,
            availabilityStatus: "unavailable",
            price: null,
            productUrl: firstState.productUrl,
            affiliateUrl: firstState.affiliateUrl,
            sourceSnapshotId: firstState.sourceSnapshotId,
            observedAt: new Date(baseTime.getTime() + 2000),
          },
        });

        expect(second.changed).toBe(true);
        expect(second.observationId).not.toBeNull();

        const history = await getProviderMarketOfferHistory({
          repository,
          marketOfferId: second.offer.id,
        });

        expect(history.length).toBeGreaterThanOrEqual(2);

        summary = {
          productFound: true,
          countryCode: "PL",
          firstChanged: first.changed,
          idempotentChanged: idempotent.changed,
          secondChanged: second.changed,
          historyCount: history.length,
          rolledBack: true,
        };
        throw new SmokeRollback();
      });
    } catch (error) {
      if (error instanceof SmokeRollback) {
        console.info(summary);
        return;
      }

      throw error;
    } finally {
      await sql.end({ timeout: 5 });
    }
  });
});
