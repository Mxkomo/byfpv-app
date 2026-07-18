# Propeller Publication Action UI

This tranche connects the internal propeller publication draft UI to the
transactional publication service.

## Route

Internal route:

- `/review/[providerProductId]/publication`

The route is still protected by `PROVIDER_PRODUCT_REVIEW_UI_ENABLED=1`.

## Feature Gates

Real publication requires both flags:

- `PROVIDER_PRODUCT_REVIEW_UI_ENABLED=1`;
- `PROVIDER_PRODUCT_PUBLICATION_UI_ENABLED=1`.

The first flag protects the review UI and DB access. The second flag protects the
write action that creates a public component and publication record.

Withdrawal is controlled by an additional server-only flag:

- `PROVIDER_PRODUCT_WITHDRAWAL_UI_ENABLED=1`.

The withdrawal UI and action require both
`PROVIDER_PRODUCT_PUBLICATION_UI_ENABLED=1` and
`PROVIDER_PRODUCT_WITHDRAWAL_UI_ENABLED=1`. When publication is enabled but
withdrawal is disabled, the published state remains visible and only the
withdrawal section is hidden and blocked server-side.

## Preview vs Publish

The form has two explicit intents:

- `preview`: recalculates the draft read-only;
- `publish`: calls the transactional publication service.

The server validates the `intent` field. It does not rely on button text.

During submission both buttons are disabled for UX, but only the button that
started the action shows its pending label:

- preview submission: `Recalcul en cours`;
- publish submission: `Publication en cours`.

Preview:

- parses form values as overrides;
- calls the readiness loader;
- returns a recalculated draft;
- writes nothing.

Publish:

- validates both feature gates;
- validates the bound provider product id;
- requires explicit checkbox confirmation;
- parses the same overrides;
- calls `publishPropellerProviderProduct(...)`;
- revalidates only the affected catalog, builder, and review paths.

The browser never sends a draft as truth. It only sends form values, intent, and
the confirmation checkbox.

## Confirmation

The publication section includes a required checkbox:

`confirmPublication`

Without this checkbox, the Server Action returns a safe error and does not call
the publication repository.

## Transactional Service

Publication is delegated to the validated backend service. The UI does not run
SQL mutations directly and does not call the provider-product-publication
foundation by itself.

The service still guarantees:

- draft recalculated from PostgreSQL;
- provider product locked with `FOR UPDATE`;
- one transaction;
- public component creation;
- `price_cents = null`;
- publication status `published`;
- audit event;
- rollback on error.

## Errors

Known publication errors are mapped to safe UI messages:

- not ready;
- slug conflict;
- already published;
- withdrawn republication unsupported;
- existing component link;
- not found;
- repository or invalid database data.

The UI never returns SQL, constraint details, stack traces, `DATABASE_URL`, raw
payloads, secrets, provider prices, or market offers.

## Published State

After success, the form is replaced by a published state showing:

- public slug;
- status `Publié`;
- public component link when the real builder detail route can be constructed;
- return link to the review detail.

It also states that public price is still empty and will later come from active
market offers.

## Refresh Behaviour

On a full refresh, the page reads the existing publication state server-side.
The PostgreSQL projection is validated before it reaches React. Incoherent rows,
such as a published publication without a linked public component or a linked
component without slug/category data, are rejected as safe server errors rather
than being rendered as partial public links.

- no publication: show the form;
- unpublished without component link: show the form;
- published: show the published state, no publish button;
- withdrawn: show a non-publishable state;
- unpublished with component link: show an explicit linked state.

This prevents silently proposing a second component creation after publication.

## Revalidation

After publication, the action revalidates:

- `/components`;
- `/builder/catalog`;
- `/builder/select/propeller`;
- `/review/[providerProductId]`;
- `/review/[providerProductId]/publication`;
- the public builder component detail path when available.

## Scope

This tranche adds no migration and no new persistence outside the existing
transactional publication service. It does not read market offers, provider
global prices, raw payloads, or AliExpress data.

## Visual Validation

Manual validation must use a local approved propeller provider product, a new
slug, and valid propeller specs. A successful publication is persistent in the
local database.
