import { describe, expect, it } from "vitest";
import { ProviderMarketOfferError } from "./provider-market-offer-errors";
import { createInMemoryProviderMarketOfferRepository } from "./in-memory-provider-market-offer-repository";
import {
  getCurrentProviderMarketOffer,
  getProviderMarketOfferHistory,
  listCurrentProviderMarketOffersForProduct,
  recordProviderMarketOfferObservation,
} from "./provider-market-offer";
import {
  hashProviderMarketOfferContent,
  normalizeProviderMarketOfferObservationInput,
} from "./provider-market-offer-normalization";
import type { RecordProviderMarketOfferObservationInput } from "./provider-market-offer-types";

const firstObservedAt = new Date("2026-07-15T10:00:00.000Z");
const secondObservedAt = new Date("2026-07-15T11:00:00.000Z");
const thirdObservedAt = new Date("2026-07-15T12:00:00.000Z");

function validInput(
  overrides: Partial<RecordProviderMarketOfferObservationInput> = {},
): RecordProviderMarketOfferObservationInput {
  return {
    providerProductId: "provider-product-1",
    scope: "listing",
    providerVariantId: null,
    countryCode: "FR",
    availabilityStatus: "available",
    price: {
      amount: "12.90",
      currency: "EUR",
    },
    productUrl: "https://example.com/product",
    affiliateUrl: "https://example.com/affiliate",
    sourceSnapshotId: "snapshot-1",
    observedAt: firstObservedAt,
    ...overrides,
  };
}

async function record(
  repository: ReturnType<
    typeof createInMemoryProviderMarketOfferRepository
  >["repository"],
  overrides: Partial<RecordProviderMarketOfferObservationInput> = {},
) {
  return recordProviderMarketOfferObservation({
    repository,
    input: validInput(overrides),
  });
}

describe("provider market offer validation and normalization", () => {
  it("normalizes a legacy provider-product observation as listing-level", () => {
    const normalized = normalizeProviderMarketOfferObservationInput(
      validInput({ scope: undefined, providerVariantId: undefined }),
    );

    expect(normalized).toMatchObject({
      scope: "listing",
      providerVariantId: null,
    });
  });

  it("accepts a variant-level offer only with a provider variant", () => {
    expect(
      normalizeProviderMarketOfferObservationInput(
        validInput({ scope: "variant", providerVariantId: "variant-1" }),
      ),
    ).toMatchObject({ scope: "variant", providerVariantId: "variant-1" });

    expect(() =>
      normalizeProviderMarketOfferObservationInput(
        validInput({ scope: "variant", providerVariantId: null }),
      ),
    ).toThrowError(ProviderMarketOfferError);
  });

  it("rejects a provider variant on a listing-level offer", () => {
    expect(() =>
      normalizeProviderMarketOfferObservationInput(
        validInput({ scope: "listing", providerVariantId: "variant-1" }),
      ),
    ).toThrowError(ProviderMarketOfferError);
  });

  it("accepts a supported market", () => {
    const normalized = normalizeProviderMarketOfferObservationInput(validInput());

    expect(normalized.countryCode).toBe("FR");
  });

  it("rejects an unsupported market", () => {
    expect(() =>
      normalizeProviderMarketOfferObservationInput(
        validInput({ countryCode: "US" as "FR" }),
      ),
    ).toThrowError(ProviderMarketOfferError);
  });

  it("accepts the available availability status", () => {
    const normalized = normalizeProviderMarketOfferObservationInput(
      validInput({ availabilityStatus: "available" }),
    );

    expect(normalized.availabilityStatus).toBe("available");
  });

  it("rejects an invalid availability status", () => {
    expect(() =>
      normalizeProviderMarketOfferObservationInput(
        validInput({ availabilityStatus: "preorder" as "available" }),
      ),
    ).toThrowError(ProviderMarketOfferError);
  });

  it("accepts a valid price", () => {
    const normalized = normalizeProviderMarketOfferObservationInput(
      validInput({ price: { amount: "0.99", currency: "eur" } }),
    );

    expect(normalized.price).toEqual({ amount: "0.99", currency: "EUR" });
  });

  it("rejects a negative price", () => {
    expect(() =>
      normalizeProviderMarketOfferObservationInput(
        validInput({ price: { amount: "-1", currency: "EUR" } }),
      ),
    ).toThrowError(ProviderMarketOfferError);
  });

  it("normalizes the currency to uppercase", () => {
    const normalized = normalizeProviderMarketOfferObservationInput(
      validInput({ price: { amount: "12", currency: "usd" } }),
    );

    expect(normalized.price?.currency).toBe("USD");
  });

  it("accepts an https URL", () => {
    const normalized = normalizeProviderMarketOfferObservationInput(
      validInput({ productUrl: "https://example.com/item" }),
    );

    expect(normalized.productUrl).toBe("https://example.com/item");
  });

  it("rejects a javascript URL", () => {
    expect(() =>
      normalizeProviderMarketOfferObservationInput(
        validInput({ productUrl: "javascript:alert(1)" }),
      ),
    ).toThrowError(ProviderMarketOfferError);
  });

  it("rejects an invalid observedAt date", () => {
    expect(() =>
      normalizeProviderMarketOfferObservationInput(
        validInput({ observedAt: new Date(Number.NaN) }),
      ),
    ).toThrowError(ProviderMarketOfferError);
  });
});

describe("provider market offer content hash", () => {
  it("produces the same hash for the same commercial state", () => {
    const left = normalizeProviderMarketOfferObservationInput(validInput());
    const right = normalizeProviderMarketOfferObservationInput(validInput());

    expect(left.contentHash).toBe(right.contentHash);
  });

  it("excludes observedAt from the hash", () => {
    const left = normalizeProviderMarketOfferObservationInput(
      validInput({ observedAt: firstObservedAt }),
    );
    const right = normalizeProviderMarketOfferObservationInput(
      validInput({ observedAt: secondObservedAt }),
    );

    expect(left.contentHash).toBe(right.contentHash);
  });

  it("changes the hash when the price changes", () => {
    const left = normalizeProviderMarketOfferObservationInput(validInput());
    const right = normalizeProviderMarketOfferObservationInput(
      validInput({ price: { amount: "13.90", currency: "EUR" } }),
    );

    expect(left.contentHash).not.toBe(right.contentHash);
  });

  it("changes the hash when availability changes", () => {
    const left = normalizeProviderMarketOfferObservationInput(validInput());
    const right = normalizeProviderMarketOfferObservationInput(
      validInput({ availabilityStatus: "unavailable" }),
    );

    expect(left.contentHash).not.toBe(right.contentHash);
  });

  it("changes the hash when a URL changes", () => {
    const left = normalizeProviderMarketOfferObservationInput(validInput());
    const right = normalizeProviderMarketOfferObservationInput(
      validInput({ affiliateUrl: "https://example.com/other-affiliate" }),
    );

    expect(left.contentHash).not.toBe(right.contentHash);
  });

  it("changes the hash when the market changes", () => {
    const left = hashProviderMarketOfferContent({
      countryCode: "FR",
      availabilityStatus: "available",
      price: null,
      productUrl: null,
      affiliateUrl: null,
      sourceSnapshotId: null,
    });
    const right = hashProviderMarketOfferContent({
      countryCode: "BE",
      availabilityStatus: "available",
      price: null,
      productUrl: null,
      affiliateUrl: null,
      sourceSnapshotId: null,
    });

    expect(left).not.toBe(right);
  });
});

describe("provider market offer first observation and reads", () => {
  it("creates a current offer for the first observation", async () => {
    const store = createInMemoryProviderMarketOfferRepository();
    const result = await record(store.repository);

    expect(result.created).toBe(true);
    expect(result.offer.providerProductId).toBe("provider-product-1");
  });

  it("creates history for the first observation", async () => {
    const store = createInMemoryProviderMarketOfferRepository();
    const result = await record(store.repository);
    const history = await getProviderMarketOfferHistory({
      repository: store.repository,
      marketOfferId: result.offer.id,
    });

    expect(history).toHaveLength(1);
    expect(history[0]?.contentHash).toBe(result.offer.contentHash);
  });

  it("reads the current state", async () => {
    const store = createInMemoryProviderMarketOfferRepository();
    await record(store.repository);
    const offer = await getCurrentProviderMarketOffer({
      repository: store.repository,
      providerProductId: "provider-product-1",
      countryCode: "FR",
    });

    expect(offer?.availabilityStatus).toBe("available");
  });

  it("keeps product and market unique", async () => {
    const store = createInMemoryProviderMarketOfferRepository();
    await record(store.repository);
    await record(store.repository, { observedAt: secondObservedAt });

    expect(store.offers).toHaveLength(1);
  });

  it("keeps another market independent", async () => {
    const store = createInMemoryProviderMarketOfferRepository();
    await record(store.repository, { countryCode: "FR" });
    await record(store.repository, { countryCode: "BE" });

    expect(store.offers.map((offer) => offer.countryCode).sort()).toEqual([
      "BE",
      "FR",
    ]);
  });

  it("keeps another product independent", async () => {
    const store = createInMemoryProviderMarketOfferRepository();
    await record(store.repository, { providerProductId: "provider-product-1" });
    await record(store.repository, { providerProductId: "provider-product-2" });

    expect(store.offers.map((offer) => offer.providerProductId).sort()).toEqual([
      "provider-product-1",
      "provider-product-2",
    ]);
  });
});

describe("provider market offer idempotence", () => {
  it("preserves listing scope across repeated observations", async () => {
    const store = createInMemoryProviderMarketOfferRepository();
    await record(store.repository);
    const second = await record(store.repository, {
      observedAt: secondObservedAt,
    });

    expect(second).toMatchObject({
      changed: false,
      offer: { scope: "listing", providerVariantId: null },
    });
    expect(store.offers).toHaveLength(1);
  });

  it("marks the same commercial state as unchanged", async () => {
    const store = createInMemoryProviderMarketOfferRepository();
    await record(store.repository);
    const result = await record(store.repository, { observedAt: secondObservedAt });

    expect(result.changed).toBe(false);
  });

  it("does not create a new observation for the same hash", async () => {
    const store = createInMemoryProviderMarketOfferRepository();
    await record(store.repository);
    await record(store.repository, { observedAt: secondObservedAt });

    expect(store.observations).toHaveLength(1);
  });

  it("updates lastSeen when the same state is observed again", async () => {
    const store = createInMemoryProviderMarketOfferRepository();
    await record(store.repository);
    const result = await record(store.repository, { observedAt: secondObservedAt });

    expect(result.offer.lastSeenAt).toEqual(secondObservedAt);
  });

  it("updates currentObservedAt when the same state is observed again", async () => {
    const store = createInMemoryProviderMarketOfferRepository();
    await record(store.repository);
    const result = await record(store.repository, { observedAt: secondObservedAt });

    expect(result.offer.currentObservedAt).toEqual(secondObservedAt);
  });

  it("preserves firstSeen for the same state", async () => {
    const store = createInMemoryProviderMarketOfferRepository();
    await record(store.repository);
    const result = await record(store.repository, { observedAt: secondObservedAt });

    expect(result.offer.firstSeenAt).toEqual(firstObservedAt);
  });

  it("preserves the current hash for the same state", async () => {
    const store = createInMemoryProviderMarketOfferRepository();
    const first = await record(store.repository);
    const second = await record(store.repository, { observedAt: secondObservedAt });

    expect(second.offer.contentHash).toBe(first.offer.contentHash);
  });
});

describe("provider market offer versioning", () => {
  it("marks a price change as changed", async () => {
    const store = createInMemoryProviderMarketOfferRepository();
    await record(store.repository);
    const result = await record(store.repository, {
      price: { amount: "14.90", currency: "EUR" },
      observedAt: secondObservedAt,
    });

    expect(result.changed).toBe(true);
  });

  it("marks an availability change as changed", async () => {
    const store = createInMemoryProviderMarketOfferRepository();
    await record(store.repository);
    const result = await record(store.repository, {
      availabilityStatus: "unavailable",
      price: null,
      observedAt: secondObservedAt,
    });

    expect(result.changed).toBe(true);
  });

  it("creates a new observation for changed commercial state", async () => {
    const store = createInMemoryProviderMarketOfferRepository();
    await record(store.repository);
    await record(store.repository, {
      price: { amount: "14.90", currency: "EUR" },
      observedAt: secondObservedAt,
    });

    expect(store.observations).toHaveLength(2);
  });

  it("updates the current state after a changed observation", async () => {
    const store = createInMemoryProviderMarketOfferRepository();
    await record(store.repository);
    const result = await record(store.repository, {
      price: { amount: "14.90", currency: "EUR" },
      observedAt: secondObservedAt,
    });

    expect(result.offer.price?.amount).toBe("14.90");
  });

  it("preserves firstSeen after a changed observation", async () => {
    const store = createInMemoryProviderMarketOfferRepository();
    await record(store.repository);
    const result = await record(store.repository, {
      price: { amount: "14.90", currency: "EUR" },
      observedAt: secondObservedAt,
    });

    expect(result.offer.firstSeenAt).toEqual(firstObservedAt);
  });

  it("returns history in deterministic order", async () => {
    const store = createInMemoryProviderMarketOfferRepository();
    const first = await record(store.repository);
    await record(store.repository, {
      price: { amount: "14.90", currency: "EUR" },
      observedAt: secondObservedAt,
    });
    await record(store.repository, {
      price: { amount: "15.90", currency: "EUR" },
      observedAt: thirdObservedAt,
    });
    const history = await getProviderMarketOfferHistory({
      repository: store.repository,
      marketOfferId: first.offer.id,
    });

    expect(history.map((observation) => observation.observedAt)).toEqual([
      firstObservedAt,
      secondObservedAt,
      thirdObservedAt,
    ]);
  });
});

describe("provider market offer repository errors and atomicity", () => {
  it("rejects invalid input before repository mutation", async () => {
    const store = createInMemoryProviderMarketOfferRepository();

    await expect(
      recordProviderMarketOfferObservation({
        repository: store.repository,
        input: validInput({ providerProductId: "" }),
      }),
    ).rejects.toMatchObject({ code: "invalid-input" });
  });

  it("returns null when a current offer is absent", async () => {
    const store = createInMemoryProviderMarketOfferRepository();
    const offer = await getCurrentProviderMarketOffer({
      repository: store.repository,
      providerProductId: "missing-product",
      countryCode: "FR",
    });

    expect(offer).toBeNull();
  });

  it("lists offers in canonical market order", async () => {
    const store = createInMemoryProviderMarketOfferRepository();
    await record(store.repository, { countryCode: "PL" });
    await record(store.repository, { countryCode: "FR" });
    await record(store.repository, { countryCode: "BE" });
    const offers = await listCurrentProviderMarketOffersForProduct({
      repository: store.repository,
      providerProductId: "provider-product-1",
    });

    expect(offers.map((offer) => offer.countryCode)).toEqual(["FR", "BE", "PL"]);
  });

  it("maps unknown repository errors to safe errors", async () => {
    const store = createInMemoryProviderMarketOfferRepository();
    store.failWithUnknownRepositoryError();

    await expect(record(store.repository)).rejects.toMatchObject({
      code: "repository-error",
      message: "Persistance de l’offre fournisseur impossible.",
    });
  });

  it("leaves state unchanged when failure happens before mutation", async () => {
    const store = createInMemoryProviderMarketOfferRepository();
    store.failNextMutation();

    await expect(record(store.repository)).rejects.toMatchObject({
      code: "repository-error",
    });
    expect(store.offers).toHaveLength(0);
    expect(store.observations).toHaveLength(0);
  });

  it("does not mutate previous observations after later changes", async () => {
    const store = createInMemoryProviderMarketOfferRepository();
    await record(store.repository);
    const firstObservation = store.observations[0];
    await record(store.repository, {
      price: { amount: "14.90", currency: "EUR" },
      observedAt: secondObservedAt,
    });

    expect(store.observations[0]).toEqual(firstObservation);
  });

  it("rejects an older observation with the same commercial state", async () => {
    const store = createInMemoryProviderMarketOfferRepository();
    await record(store.repository, { observedAt: thirdObservedAt });

    await expect(
      record(store.repository, { observedAt: secondObservedAt }),
    ).rejects.toMatchObject({ code: "invalid-input" });

    const offer = await getCurrentProviderMarketOffer({
      repository: store.repository,
      providerProductId: "provider-product-1",
      countryCode: "FR",
    });

    expect(offer?.currentObservedAt).toEqual(thirdObservedAt);
    expect(store.observations).toHaveLength(1);
  });

  it("rejects an older observation with a different commercial state", async () => {
    const store = createInMemoryProviderMarketOfferRepository();
    await record(store.repository, { observedAt: thirdObservedAt });

    await expect(
      record(store.repository, {
        price: { amount: "9.90", currency: "EUR" },
        observedAt: secondObservedAt,
      }),
    ).rejects.toMatchObject({ code: "invalid-input" });

    const offer = await getCurrentProviderMarketOffer({
      repository: store.repository,
      providerProductId: "provider-product-1",
      countryCode: "FR",
    });

    expect(offer?.price?.amount).toBe("12.90");
    expect(store.observations).toHaveLength(1);
  });
});
