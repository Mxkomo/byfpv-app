# AliExpress Market Offer Persistent Runner

## Objective

This runner executes the existing market-offer ingestion pipeline against real
AliExpress and the real local PostgreSQL database without a rollback.

It is intended to create the first persistent local rows in:

- `private.provider_product_market_offers`
- `private.provider_product_market_offer_observations`

It does not modify the review UI, does not create migrations, and does not write
to `private.provider_products`.

## Difference From The Rollback Smoke

`npm run aliexpress:market-offer-ingest:smoke` proves that the full pipeline can
write inside a transaction and then rolls back everything.

`npm run aliexpress:market-offer-ingest` is persistent:

- no `SmokeRollback`;
- no voluntary rollback;
- no cleanup `DELETE`;
- no compensating observation.

Valid observations remain in the local database.

## Local Only

The runner refuses non-local PostgreSQL databases. There is no remote override
flag in this tranche.

The declared capability is:

```ts
ALIEXPRESS_MARKET_OFFER_PERSISTENT_RUNNER_USES_REMOTE_DB = false
```

## Required Flags

The command is disabled by default.

Required to run:

```bash
ALIEXPRESS_MARKET_OFFER_INGEST_RUN=1
ALIEXPRESS_MARKET_OFFER_INGEST_ALLOW_DB_WRITE=1
```

If `RUN` is absent, the command exits successfully in disabled mode and does not
load AliExpress secrets or `DATABASE_URL`.

If `RUN=1` but `ALLOW_DB_WRITE` is absent, configuration is rejected safely.

## Markets

`ALIEXPRESS_MARKET_OFFER_INGEST_MARKETS` is required when enabled.

Format:

```text
FR,PL
```

Rules:

- canonical ByFPV markets only;
- whitespace trimmed;
- lowercase accepted through the shared market parser;
- duplicates removed;
- canonical ByFPV order restored;
- 1 to 8 markets.

## Product Limit

`ALIEXPRESS_MARKET_OFFER_INGEST_LIMIT` is required when enabled.

Rules:

- strict integer string;
- minimum 1;
- maximum 50;
- no permissive parsing such as `3abc`.

## Approved Only

`ALIEXPRESS_MARKET_OFFER_INGEST_APPROVED_ONLY` is optional.

Rules:

- absent -> `true`;
- `1` -> `true`;
- `0` -> `false`;
- any other value is invalid.

For the first local run, `0` can be used to find enough local candidates.

## Execution Architecture

The runner is only:

```text
configuration
  -> safety checks
  -> create real dependencies
  -> call runAliExpressMarketOfferIngestionBatch(...)
  -> print safe summary
  -> close PostgreSQL connection
```

It reuses:

- `createAliExpressClient`
- `createPostgresAliExpressMarketOfferIngestionRepository`
- `createPostgresProviderMarketOfferRepository`
- `runAliExpressMarketOfferIngestionBatch`

It does not reimplement product-detail validation, affiliate link handling,
hashing, idempotence, or market-offer persistence.

## PostgreSQL Connections

The runner creates one explicit PostgreSQL client:

```ts
postgres(databaseUrl, { max: 1 })
```

That client is injected into both repositories and closed in `finally`.

The runner does not keep a global PostgreSQL transaction open around AliExpress
network calls. Each market-offer mutation uses the existing transactional
guarantees in `provider-market-offers`.

## Success Criteria

The runner fails if:

- no candidate product is found;
- configuration is invalid;
- the database is not local;
- no eligible offer is persisted or recognized as unchanged.

Valid success includes:

- created offers;
- changed offers;
- idempotent unchanged offers on a repeat run.

The runner does not require a new observation on every run because identical
content is idempotent.

## Counts Before And After

The runner prints safe before/after counts:

- current offer count;
- immutable observation count.

These help verify the first run and later idempotent reruns.

## No FX

The runner does not convert currencies. It relies on the market-aware AliExpress
request and persists only prices that already match the expected returned
currency policy enforced by the ingestion module.

## No Provider Product Writes

The runner never updates:

- `provider_products.price_amount`
- `provider_products.price_currency`
- `provider_products.product_url`
- `provider_products.affiliate_url`
- `provider_products.review_status`
- `provider_products.reviewed_category`
- classification fields
- spec extraction fields

It only selects existing products and writes through the market-offer module.

## Example

```bash
ALIEXPRESS_MARKET_OFFER_INGEST_RUN=1 \
ALIEXPRESS_MARKET_OFFER_INGEST_ALLOW_DB_WRITE=1 \
ALIEXPRESS_MARKET_OFFER_INGEST_MARKETS=FR,PL \
ALIEXPRESS_MARKET_OFFER_INGEST_LIMIT=3 \
ALIEXPRESS_MARKET_OFFER_INGEST_APPROVED_ONLY=0 \
npm run aliexpress:market-offer-ingest
```

No real key or secret should be written in documentation or logs.
