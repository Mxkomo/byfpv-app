# AliExpress Market Offer Ingestion

## Objective

This tranche adds the first bounded backend ingestion for AliExpress
market-specific offers. It starts from existing `private.provider_products`
rows, requests AliExpress product detail with an explicit ByFPV market context,
and records validated commercial observations through the existing
`provider-market-offers` module.

No UI, migration, public catalog publication, builder change, currency
conversion, or backfill is introduced here.

## Global Product vs Market Offer

`private.provider_products` remains the stable global identity for a provider
product. Its historical global commercial columns are left untouched:

- `price_amount`
- `price_currency`
- `product_url`
- `affiliate_url`

The ingestion added here writes only through:

- `private.provider_product_market_offers`
- `private.provider_product_market_offer_observations`

The older ingestion pipeline is not reused for market-specific prices because
that would risk overwriting the global `provider_products` columns with the
last market processed.

## Candidate Selection

The refresh candidate repository selects only existing AliExpress provider
products and returns:

- `providerProductId`
- `externalProductId`

It never returns raw payloads or snapshots.

`approvedOnly` defaults to `true` for normal batches so supplier calls are
focused on products already validated by human review. Local smoke mode can pass
`approvedOnly = false` to find a deterministic local candidate.

The provider product limit is bounded from 1 to 50.

## Market-Aware Detail

For each candidate and market, the batch calls:

```ts
getProductDetailForMarket({
  productId: candidate.externalProductId,
  marketContext: { countryCode: market },
})
```

The market country is validated against the shared ByFPV market list. The
requested currency is derived by the shared market currency mapping:

- FR, BE, DE, ES, IT, NL, PT -> EUR
- PL -> PLN

## Eligibility Rules

A detail response is persisted only when all rules pass:

1. The detail request succeeds.
2. `detail.externalId` is exactly the requested external product id.
3. `detail.price` is present and valid.
4. The returned currency equals the requested market currency.

If the detail call fails, no offer is written and no existing offer is changed.
A detail failure is not interpreted as `unavailable`.

If AliExpress returns a different product id, the response is ignored.

If the price is absent, the response is ignored. The ingestion never reuses an
old price as if it were fresh.

If the requested currency and returned currency differ, the response is ignored.
ByFPV does not convert prices locally and does not rewrite the returned
currency.

## Availability

Every observation created by this tranche uses:

```ts
availabilityStatus = "unknown"
```

The current live signals do not yet justify `available` or `unavailable`.

Explicitly not inferred:

- detail success -> available
- detail failure -> unavailable
- search absence -> unavailable

## Source Snapshot

This tranche does not persist market-specific raw detail payloads. Therefore:

```ts
sourceSnapshotId = null
```

It does not reuse `provider_products.last_snapshot_id`, because that snapshot
does not prove provenance for the current market-specific detail response.

## URLs and Affiliate Links

The product URL comes from the validated AliExpress detail URL when present.
Only `http:` and `https:` URLs are accepted.

For eligible details with a product URL, affiliate links are generated with:

```ts
generateAffiliateLinksForMarket(...)
```

The implementation batches URLs by market when possible.

If affiliate link generation fails, the fresh market price can still be recorded.
To avoid deleting useful existing data because of a transient link failure:

- keep the current `affiliateUrl` when no new affiliate URL is available;
- keep the current `productUrl` when the fresh detail has no valid product URL.

Fresh prices are never preserved from the old offer.

## Idempotence

The batch delegates hash, idempotence, current-state updates, immutable history,
and temporal ordering to `provider-market-offers`.

An identical second run records no new historical observation. A changed
commercial state creates a new immutable observation.

## Partial Errors

The batch is tolerant of per-product and per-market failures:

- detail failures;
- product id mismatches;
- missing prices;
- currency mismatches;
- affiliate link failures;
- individual persistence failures.

The summary is aggregated and safe. It never includes raw payloads, secrets,
signed requests, `DATABASE_URL`, tracking IDs, or sensitive headers.

## Smoke

`npm run aliexpress:market-offer-ingest:smoke` is disabled by default.

It requires both flags:

```bash
ALIEXPRESS_MARKET_OFFER_INGEST_SMOKE=1
ALIEXPRESS_MARKET_OFFER_INGEST_ALLOW_DB_WRITE=1
```

Without both flags, it does not load AliExpress secrets, does not load
`DATABASE_URL`, does not contact the network, and does not connect to
PostgreSQL.

When enabled manually, the smoke:

- refuses non-local PostgreSQL databases;
- uses real AliExpress calls;
- uses the real PostgreSQL candidate repository;
- uses the real `provider-market-offers` PostgreSQL repository;
- runs inside a single external PostgreSQL transaction;
- verifies at least one offer observation is recordable;
- always rolls the transaction back with a sentinel error.

The rollback is the only restoration mechanism. The smoke does not `DELETE`,
does not mutate historical observations after the fact, and does not create a
compensating observation.

Counts before and after rollback must match exactly.
