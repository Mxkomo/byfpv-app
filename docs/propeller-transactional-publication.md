# Propeller Transactional Publication

This tranche adds the first backend publication service for a real catalog
component. It is deliberately propeller-only.

## Contract

The service accepts only:

- `providerProductId`;
- explicit human `PropellerPublicationDraftOverrides`.

It never accepts a client-supplied draft as truth. The draft is recalculated
server-side from the current PostgreSQL data and the submitted overrides.

## Transaction

Publication runs in a single PostgreSQL transaction:

1. `BEGIN`;
2. lock `private.provider_products` by `providerProductId` with `FOR UPDATE`;
3. fail as `not-found` if the provider product does not exist;
4. read any existing provider publication;
5. apply the existing publication policy;
6. load the current provider product and current spec-rules-v2 extraction;
7. recalculate the propeller readiness draft;
8. require `ready-for-publication-validation`;
9. resolve `public.component_categories.slug = 'propeller'`;
10. check the public component slug with a minimal `{ id, slug }` projection;
11. insert `public.components`;
12. call the existing provider-product-publication foundation;
13. let the foundation create the audit event;
14. `COMMIT`.

The public component insert, publication transition, and audit event are atomic.
An error after component creation rolls the whole transaction back.

The early provider-product lock serializes concurrent publication attempts for
the same supplier product before any public component can be created. The
foundation may lock the same row again later in the same transaction; that is
safe and keeps the foundation's own guarantees intact.

## Public Component Mapping

The created `public.components` row uses:

- `category_id`: resolved from the public `propeller` category;
- `brand`: human-confirmed draft value;
- `model`: human-confirmed draft value;
- `slug`: human-confirmed draft value;
- `description`: human-confirmed value or `null`;
- `image_url`: human-confirmed value or `null`;
- `specifications`: the eight confirmed propeller specs validated by the real
  catalog `PropellerSpecificationsSchema`;
- `price_cents`: always `null`.

Suggested description or image values are not silently published.

## Price

No provider global price is read or copied. No market offer price is read. No FX
conversion is performed. Public market-aware prices will be handled later from
market offers.

## Slug Conflicts

The service checks for an existing public component slug before insert using only
`id` and `slug`. It does not read the existing component's price, specs, brand,
model, description, or image for conflict detection.

During insert, only PostgreSQL unique violations for the real slug constraint
`components_slug_key` are mapped to the safe `slug-conflict` error. Other unique
violations remain safe repository errors. This tranche does not deduplicate
multiple supplier sources into the same public component.

## Existing Publications

The first version is conservative:

- no publication record: allowed;
- `published`: rejected as `already-published`;
- `withdrawn`: rejected as `withdrawn-republication-not-supported`;
- `unpublished` with an existing component link: rejected as
  `existing-component-link`;
- `unpublished` without a component link: allowed and transitioned to published
  in the same transaction.

The service never creates a second public component for an already published
provider product.

## Publication Foundation

The service reuses the existing provider-product-publication foundation for the
publication transition and audit event. It uses the transaction-bound PostgreSQL
repository, so `public.components`, `private.provider_product_publications`, and
`private.provider_product_publication_events` are updated together.

## Smoke

`npm run propeller-publication:smoke` is disabled by default.

Enable it only for local rollback-safe validation:

```sh
PROPELLER_PUBLICATION_SMOKE_ALLOW_DB_WRITE=1 \
npm run propeller-publication:smoke
```

The smoke refuses remote databases, has no remote override, creates a real public
component and publication event inside a transaction, proves the rows are visible
inside that transaction, then rolls back with a sentinel error. It does not use
`DELETE`, compensating `UPDATE`, or a cleanup event.

## Scope

This tranche has:

- no UI change;
- no migration;
- no catalog or builder read change;
- no AliExpress call;
- no market-offer read;
- no raw payload read.
