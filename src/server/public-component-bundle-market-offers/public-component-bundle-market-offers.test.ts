import { describe, expect, it } from "vitest";
import {
  loadPublicComponentBundleMarketOffers,
  PublicComponentBundleMarketOffersError,
} from ".";
import type {
  PublicComponentBundleMarketOfferRow,
  PublicComponentBundleMarketOffersRepository,
} from "./public-component-bundle-market-offers-types";

const bundleId = "11111111-1111-4111-8111-111111111111";
const observedAt = new Date("2026-07-26T12:00:00.000Z");

function row(
  overrides: Partial<PublicComponentBundleMarketOfferRow> = {},
): PublicComponentBundleMarketOfferRow {
  return {
    bundle_id: bundleId,
    catalog_status: "active",
    provider: "fixture",
    external_product_id: "stack-core-f7-55a",
    offer_scope: "catalog-item",
    provider_variant_id: null,
    country_code: "FR",
    availability_status: "available",
    price_amount: "94.90",
    price_currency: "EUR",
    product_url: "https://byfpv-review-fixtures.invalid/stack",
    affiliate_url: null,
    current_observed_at: observedAt,
    ...overrides,
  };
}

function repository(
  rows: readonly PublicComponentBundleMarketOfferRow[],
): PublicComponentBundleMarketOffersRepository {
  return {
    async load() {
      return rows;
    },
  };
}

describe("public component bundle market offers", () => {
  it("loads the immutable FR EUR 94.90 bundle offer", async () => {
    await expect(
      loadPublicComponentBundleMarketOffers({
        repository: repository([row()]),
        publicBundleId: bundleId,
        market: "FR",
      }),
    ).resolves.toEqual({
      publicBundleId: bundleId,
      catalogStatus: "active",
      market: "FR",
      currency: "EUR",
      offers: [
        {
          scope: "catalog-item",
          provider: "fixture",
          externalProductId: "stack-core-f7-55a",
          market: "FR",
          currency: "EUR",
          price: { amount: "94.90", currency: "EUR" },
          availabilityStatus: "available",
          productUrl: "https://byfpv-review-fixtures.invalid/stack",
          affiliateUrl: null,
          offerUrl: "https://byfpv-review-fixtures.invalid/stack",
          currentObservedAt: observedAt,
        },
      ],
    });
  });

  it("keeps a withdrawn snapshot but removes its active commercial link", async () => {
    const result = await loadPublicComponentBundleMarketOffers({
      repository: repository([row({ catalog_status: "withdrawn" })]),
      publicBundleId: bundleId,
      market: "FR",
    });

    expect(result.catalogStatus).toBe("withdrawn");
    expect(result.offers[0]).toMatchObject({
      price: { amount: "94.90", currency: "EUR" },
      availabilityStatus: "unavailable",
      offerUrl: null,
    });
  });

  it("accepts a bundle without offer and rejects an unknown bundle", async () => {
    const withoutOffer = row({
      provider: null,
      external_product_id: null,
      offer_scope: null,
      provider_variant_id: null,
      country_code: null,
      availability_status: null,
      price_amount: null,
      price_currency: null,
      product_url: null,
      affiliate_url: null,
      current_observed_at: null,
    });

    await expect(
      loadPublicComponentBundleMarketOffers({
        repository: repository([withoutOffer]),
        publicBundleId: bundleId,
        market: "FR",
      }),
    ).resolves.toMatchObject({ offers: [] });

    await expect(
      loadPublicComponentBundleMarketOffers({
        repository: repository([]),
        publicBundleId: bundleId,
        market: "FR",
      }),
    ).rejects.toEqual(
      expect.objectContaining<
        Partial<PublicComponentBundleMarketOffersError>
      >({ code: "bundle-not-found" }),
    );
  });

  it("requires persisted provenance for variant-scoped bundle offers", async () => {
    await expect(
      loadPublicComponentBundleMarketOffers({
        repository: repository([row({ offer_scope: "variant", provider_variant_id: null })]),
        publicBundleId: bundleId,
        market: "FR",
      }),
    ).rejects.toMatchObject({ code: "invalid-database-data" });

    await expect(
      loadPublicComponentBundleMarketOffers({
        repository: repository([
          row({
            offer_scope: "variant",
            provider_variant_id: "33333333-3333-4333-8333-333333333333",
          }),
        ]),
        publicBundleId: bundleId,
        market: "FR",
      }),
    ).resolves.toMatchObject({ offers: [{ scope: "variant" }] });

    await expect(
      loadPublicComponentBundleMarketOffers({
        repository: repository([row({ offer_scope: "listing", provider_variant_id: null })]),
        publicBundleId: bundleId,
        market: "FR",
      }),
    ).resolves.toMatchObject({ offers: [{ scope: "listing" }] });
  });

  it("rejects mismatched market, currency and duplicate-target corruption", async () => {
    for (const invalidRow of [
      row({ country_code: "DE" }),
      row({ price_currency: "PLN" }),
      row({ bundle_id: "other-bundle" }),
    ]) {
      await expect(
        loadPublicComponentBundleMarketOffers({
          repository: repository([invalidRow]),
          publicBundleId: bundleId,
          market: "FR",
        }),
      ).rejects.toMatchObject({ code: "invalid-database-data" });
    }
  });
});
