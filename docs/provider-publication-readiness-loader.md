# Provider Publication Readiness Loader

This tranche adds the server-side read-only layer that loads the private data
needed to prepare a propeller publication readiness draft.

It does not publish, create `public.components`, write publication events, read
market offers, read provider prices, create migrations, or change any UI.

## Layers

The implementation keeps three responsibilities separate.

Repository:

- reads the minimal private PostgreSQL projection;
- performs no readiness logic;
- performs no catalog mapping;
- performs no write.

Loader:

- validates `providerProductId`;
- asks the repository for the current extraction version;
- handles not-found safely;
- converts the repository source into the pure mapper input;
- calls `preparePropellerPublicationDraft`.

Mapper:

- remains pure;
- supports only `propeller`;
- produces the draft with suggestions, missing fields, confirmation state, and
  readiness.

## Repository Contract

The read-only source contains only:

- provider product `id`;
- `reviewStatus`;
- `reviewedCategory`;
- `title`;
- `imageUrl`;
- optional extraction `extractorVersion`;
- extraction `category`;
- extraction `specifications`.

The source never includes raw payload, snapshots, global provider prices, product
URLs, affiliate URLs, market offers, content hashes, or secrets.

## PostgreSQL Projection

The PostgreSQL repository reads:

From `private.provider_products`:

- `id`;
- `review_status`;
- `reviewed_category`;
- `title`;
- `image_url`.

From `private.provider_product_spec_extractions`:

- `extractor_version`;
- `category`;
- `specs`.

It uses a single `left join lateral` so the provider product is returned even
when no matching extraction exists.

## Extraction Version

The loader always requests `FPV_PRODUCT_SPEC_EXTRACTOR_VERSION`, currently
`spec-rules-v2`.

The repository must not silently use an older extraction or an extraction from
another version. If no current-version extraction exists, the source returns
`extraction: null` and the pure mapper marks extracted fields as missing.

## Database Validation

The PostgreSQL repository validates the row shape before returning it to the
loader:

- non-empty provider product id;
- valid review status;
- reviewed category is canonical or null;
- title and image URL are string or null;
- extraction category is canonical;
- propeller specs have the expected extracted field shape.

Invalid database data is reported as a safe repository-domain error without SQL,
database URLs, raw payload, or secrets.

## Overrides

The loader accepts the existing `PropellerPublicationDraftOverrides` type.

Overrides are passed only to the pure mapper. They are not persisted and do not
modify provider products, extractions, publication rows, or public components.

## Price

The loader does not read:

- `price_amount`;
- `price_currency`;
- `price_cents`;
- market offer prices.

The draft continues to return `priceCents: null`. Future public price display
must use market offers for the active market, without local FX conversion.

## Scope

Only propeller readiness loading is supported in this tranche.

Other categories remain unsupported until their mappings and required human
confirmation rules are implemented explicitly.

## Smoke

A read-only local smoke is available:

```bash
PROVIDER_PUBLICATION_READINESS_ALLOW_DB_READ=1 \
npm run provider-publication-readiness:smoke
```

Without the flag, the smoke is disabled and does not load `DATABASE_URL` or
contact PostgreSQL.

With the flag, the smoke:

- requires a local PostgreSQL database;
- has no remote DB override;
- uses the real PostgreSQL repository;
- validates that the real readiness query returns a selected provider product;
- prepares a draft only when the selected product is an approved propeller with a
  compatible or absent current-version extraction;
- performs no writes.

The smoke summary is safe and limited to:

- provider product found;
- review status;
- reviewed category;
- current-version extraction found;
- extraction category;
- eligible approved propeller;
- draft prepared;
- readiness status.

It does not log title, image URL, raw payload, specs, evidence, price, URLs,
database URL, SQL, or secrets.

## No Writes

The loader and repositories do not write to:

- `public.components`;
- `private.provider_products`;
- `private.provider_product_spec_extractions`;
- `private.provider_product_publications`;
- `private.provider_product_publication_events`;
- `private.provider_product_market_offers`.
