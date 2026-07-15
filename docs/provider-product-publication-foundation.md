# Provider Product Publication Foundation

This tranche creates the backend and SQL foundation for publishing reviewed
provider products into the public catalog model.

It does not publish anything automatically, does not create
`public.components`, and does not change the public catalog, builder, review UI,
prices, or market offers.

## Separation Of Concerns

Provider review and catalog publication are separate dimensions.

Review uses `private.provider_products.review_status`:

- `pending`
- `approved`
- `rejected`

Publication uses `private.provider_product_publications.publication_status`:

- `unpublished`
- `published`
- `withdrawn`

`approved` means a provider product was validated by a human reviewer.
`published` means a publication record is active and points to an existing
`public.components` row.

An approved provider product can remain unpublished. Approving a provider
product never creates or updates a public component in this tranche.

## Private Publication Tables

The new private tables are:

- `private.provider_product_publications`
- `private.provider_product_publication_events`

Both tables live in the `private` schema, have RLS enabled, define no policies,
and revoke all privileges from `public`, `anon`, and `authenticated`.

No browser client receives direct access to these tables.

## Publication Records

`private.provider_product_publications` stores the current publication state for
one provider product.

Important fields:

- `provider_product_id`
- `public_component_id`
- `publication_status`
- `published_at`
- `withdrawn_at`

`provider_product_id` references `private.provider_products(id)`.
`public_component_id` references `public.components(id)`.

The table has `unique(provider_product_id)`. This is a current-state limitation:
one provider product can have one current publication record. It does not solve
AliExpress variants, option sets, bundles, or quantity choices. A later tranche
must model variants explicitly before generating several public components from
one provider listing.

## State Constraints

`unpublished`:

- `published_at is null`
- `withdrawn_at is null`
- `public_component_id` may be null or non-null

This allows preparing a link to a public component without exposing it as
published.

`published`:

- `public_component_id is not null`
- `published_at is not null`
- `withdrawn_at is null`

`withdrawn`:

- `withdrawn_at is not null`
- `public_component_id` may remain non-null

Withdrawal preserves the historical link to the public component. It does not
delete `public.components` and does not change provider review state.

## Publication Events

`private.provider_product_publication_events` is an append-only audit table at
the application level.

It records:

- publication id
- provider product id
- previous status
- next status
- previous public component id
- next public component id
- optional note
- creation timestamp

Notes are trimmed, empty notes become null, and notes longer than 2000
characters are rejected.

## Preconditions For Published

Changing a publication to `published` requires:

- provider product exists;
- `review_status = 'approved'`;
- `reviewed_category` is present and canonical;
- a `publicComponentId` is provided;
- the public component exists;
- the public component category slug matches `reviewed_category`.

The category check joins `public.components` to
`public.component_categories` and compares `component_categories.slug` with
`private.provider_products.reviewed_category`.

Comparing only `category_id` is not sufficient, because the reviewed category is
stored as the canonical builder slug.

## Link Semantics

The service uses explicit link-change semantics internally:

- replace the public component id;
- clear the link;
- preserve the existing link.

This avoids treating `undefined` and `null` as the same operation.

Publishing requires a final non-null `publicComponentId`.
Clearing the link is only valid when the resulting status is `unpublished`.
Withdrawal normally preserves the existing component link.

## Idempotence

Requesting the same status with the same component link is idempotent:

- no update;
- no new audit event;
- result marked unchanged.

Changing from `published + component A` to `published + component B` is a real
change when the new component satisfies all publication preconditions.

## Repositories

The module is in:

`src/server/provider-product-publication/`

It contains:

- strict types;
- safe errors;
- the service layer;
- an in-memory repository for ordinary tests;
- a PostgreSQL repository for runtime use;
- a transaction-bound PostgreSQL repository for rollback-safe smokes.

The PostgreSQL mutation locks the provider product and the current publication
record, validates preconditions inside the same transaction, updates or creates
the publication record, inserts the audit event, and commits atomically.

Repository errors are mapped to safe error codes and do not expose SQL,
`DATABASE_URL`, secrets, or raw provider payloads.

## Smoke

`npm run provider-product-publication:smoke` is disabled by default.

It only runs when:

`PROVIDER_PRODUCT_PUBLICATION_ALLOW_DB_WRITE=1`

Without the flag it does not load `DATABASE_URL` and does not contact the
database.

When enabled, it refuses non-local databases and has no remote override. The
real scenario runs inside an external PostgreSQL transaction and always rolls
back by a sentinel error. It verifies the publication state and event history
inside the transaction before rollback.

The smoke must prove a real mutation before rollback:

- at least one transition must return `changed = true`;
- the global `private.provider_product_publication_events` count must increase
  inside the transaction;
- the event count delta must cover the changed transitions;
- if the selected provider product had no publication before the transaction and
  the smoke creates `unpublished`, the publication count must also increase
  inside the transaction.

An entirely idempotent scenario is not accepted as proof of persistence.

The smoke never cleans up with `DELETE`, never creates compensating events, and
never leaves durable data.

## Out Of Scope

This tranche does not:

- create `public.components`;
- publish automatically when review status becomes approved;
- read private provider products directly from the public catalog;
- modify `/components`;
- modify `/builder`;
- modify `/review`;
- use provider market offers in the catalog;
- convert prices;
- resolve AliExpress variants;
- map all extracted provider specs into public component specs.
