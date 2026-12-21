# Provider Market Offers

This tranche adds the private backend model for provider offers per market.
It does not migrate ingestion, backfill existing products, change prices, or
publish anything to the public catalog.

## Product vs Market Offer

`private.provider_products` remains the stable global provider product identity.
Its existing global fields such as `price_amount`, `price_currency`,
`product_url`, and `affiliate_url` are left in place for compatibility with the
current ingestion pipeline.

Market-specific commercial state is additive and starts empty:

```text
private.provider_products
  -> private.provider_product_market_offers
  -> private.provider_product_market_offer_observations
```

Existing global product prices are not interpreted as FR offers because their
historical market context is not guaranteed.

## Supported Markets

The TypeScript source of truth is `SUPPORTED_MARKETS` in
`src/lib/market/market-context.ts`.

Current markets:

- FR
- BE
- DE
- ES
- IT
- NL
- PT
- PL

The SQL check constraint repeats these values explicitly and must stay aligned
with the application source of truth.

## Availability

Current offer availability is limited to:

- `unknown`
- `available`
- `unavailable`

No preorder, backorder, restricted, or discontinued state is modeled in this
first version.

## Current Offers

`private.provider_product_market_offers` stores one current commercial state per
`provider_product_id` and `country_code`.

Important fields:

- `availability_status`
- `price_amount`
- `price_currency`
- `product_url`
- `affiliate_url`
- `source_snapshot_id`
- `content_hash`
- `current_observed_at`
- `first_seen_at`
- `last_seen_at`

`price_amount` is a canonical non-negative decimal string. `price_currency` is a
three-letter uppercase currency code. Amount and currency are either both null
or both present.

`source_snapshot_id` is optional. It records provenance only when a future
market-aware ingestion knows which sanitized snapshot produced the offer.

## Immutable Observations

`private.provider_product_market_offer_observations` stores the historical
commercial changes. Repository code never updates or deletes observations.

The current offer table is updated only after an observation changes the
commercial content hash. Re-observing the same state updates timestamps on the
current offer and does not create a duplicate observation.

## Hash

The deterministic SHA-256 content hash includes only normalized commercial
state:

- `countryCode`
- `availabilityStatus`
- `price`
- `productUrl`
- `affiliateUrl`
- `sourceSnapshotId`

The hash explicitly excludes:

- `observedAt`
- `createdAt`
- `updatedAt`
- `firstSeenAt`
- `lastSeenAt`

This makes repeated observation of the same commercial state idempotent.

## Versioning Semantics

First observation for product + market:

- creates the current offer;
- creates one immutable observation;
- returns `created = true`, `changed = true`.

Same commercial state:

- updates `current_observed_at`, `last_seen_at`, and `updated_at`;
- preserves `first_seen_at`;
- creates no observation;
- returns `created = false`, `changed = false`.

Changed commercial state:

- creates a new immutable observation;
- updates the current offer;
- preserves `first_seen_at`;
- returns `created = false`, `changed = true`.

## Temporal Order

For an existing current offer, a new observation must satisfy:

```text
observedAt >= currentObservedAt
```

An older observation is rejected with a safe `invalid-input` error before any
mutation. This prevents stale commercial data from moving the current offer
backward in time, regressing `current_observed_at`, regressing `last_seen_at`,
or replacing the current commercial state with older information.

The same timestamp is still accepted.

## Transaction and Concurrency

The PostgreSQL repository performs writes in a single transaction. It uses the
unique `(provider_product_id, country_code)` key and row locking to avoid two
current offers for the same product and market.

Unknown PostgreSQL failures are mapped to safe `repository-error` messages.
SQL, connection strings, credentials, and raw provider payloads are never
returned by the domain layer.

## Security

Both tables live in the private schema, have RLS enabled, and have all
privileges revoked from `public`, `anon`, and `authenticated`.

No policy is created in this tranche.

## No Backfill

There is no automatic creation of market offers from existing
`provider_products` fields. The model begins empty until a future ingestion
step records market-aware observations explicitly.

## Smoke

`npm run provider-market-offers:smoke` is disabled by default.

It requires:

```text
PROVIDER_MARKET_OFFERS_ALLOW_DB_WRITE=1
```

Without the flag it opens no database connection and performs no writes. When
enabled manually, it refuses non-local databases, uses the real PostgreSQL
repository and real domain services, and runs the full scenario inside one
external transaction that is always rolled back.

The smoke therefore creates no durable current offer and no durable immutable
observation. Assertion failures and repository failures also roll back the
outer transaction and remain visible as smoke failures. The smoke never deletes
or updates historical observations to clean up after itself.

## Future Ingestion

A future market-aware ingestion can write:

```text
provider_product
  -> provider_product_market_offer
       country_code
       price
       currency
       availability
       supplier_url
       captured_at
```

This tranche does not call AliExpress, convert currency, geolocate users, alter
catalog publication, or modify the builder.
