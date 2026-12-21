# Propeller Publication Quality Guardrails

This tranche adds deterministic quality checks before publishing a reviewed provider
product as a public propeller component.

Scope is intentionally limited to `propeller`. The system does not change review
status, does not republish existing components, does not re-run extraction, does
not call AliExpress, and does not write any new database schema.

## Readiness vs Quality

Readiness answers whether the draft is structurally complete:

- required identity fields are present;
- all 8 propeller specifications are confirmed;
- the draft can pass `PropellerSpecificationsSchema`;
- `priceCents` remains `null`.

Quality answers whether the confirmed data looks credible enough for publication.
Both checks must pass:

- readiness must be `ready-for-publication-validation`;
- no quality blocker may be present;
- every current quality warning must be explicitly acknowledged;
- the final publication confirmation checkbox is still required.

`ready-for-publication-validation` still does not mean `published`.

## Pure Evaluation

The quality evaluator lives in:

`src/server/propeller-publication-quality/`

It is pure:

- no PostgreSQL;
- no network;
- no `process.env`;
- no React;
- no mutation.

Inputs are the provider title, reviewed category, recalculated propeller draft,
current propeller extraction when available, and warning acknowledgement codes.
The browser never sends an assessment as truth.

## Blocking Issues

Blocking issues cannot be bypassed by a checkbox:

- `category-title-conflict`
- `placeholder-brand`
- `brand-copies-slug`
- `placeholder-material`
- `placeholder-mount-type`

The title/category check reuses the existing FPV product classifier and the
canonical builder route slugs. A high-confidence classification as any canonical
category other than `propeller` blocks propeller publication. `unknown` remains
non-blocking and can only produce a warning.

There is no partial, parallel taxonomy for these conflicts.

Placeholder checks are conservative. They catch exact placeholder tokens, numeric
stand-ins, and the real failure mode where the brand copies the technical slug.
An exact brand/slug match is always blocking, even for short slugs. Containment
checks stay conservative for full technical slugs.

## Warnings

Warnings require explicit acknowledgement:

- `missing-propeller-title-signal`
- `suspicious-uniform-numeric-values`
- `confirmed-value-differs-from-extraction`

Uniform numeric values are warning-only and conservative: at least 5 of 6
independent numeric propeller fields must share the same normalized value.

Extraction divergence is checked only for extracted propeller fields:

- `diameterIn` -> `diameter_inches`
- `pitchIn` -> `pitch_inches`
- `bladeCount` -> `blade_count`

Only high and medium confidence extraction values trigger this warning. Low
confidence extraction never silently blocks or warns.

## Acknowledgements

The UI sends only machine codes for checked warnings. The server recalculates the
current issues and validates the codes.

Unknown, blocking, or stale codes are rejected for publication. The action still
recalculates the draft with the submitted overrides and returns it to the UI, so
current inputs are not lost. No transaction is started when strict
acknowledgement validation fails.

During preview, stale acknowledgements are filtered out so the form can be
recalculated without keeping obsolete confirmations.

## Transactional Publication

`publishPropellerProviderProduct(...)` recalculates quality inside the same
PostgreSQL transaction used for publication.

Order:

1. begin transaction;
2. lock `private.provider_products` with `FOR UPDATE`;
3. read existing publication;
4. recalculate readiness from transaction-bound data;
5. evaluate quality;
6. reject blockers or unacknowledged warnings;
7. resolve public propeller category;
8. check slug conflict;
9. insert `public.components`;
10. publish through the existing provider publication foundation;
11. write the existing audit event;
12. commit.

Quality is evaluated after the lock and before any public component insert. A
client cannot hide an issue by sending a stale draft.

When warning codes are acknowledged, the existing publication event `note` may
store a safe structured value:

`quality-warnings-acknowledged:code-a,code-b`

No user text, provider title, raw payload, secret, or SQL is stored in this note.

## UI

The internal route remains:

`/review/[providerProductId]/publication`

The page displays a `Qualité de la publication` section:

- blockers under `Corrections obligatoires`;
- warnings under `Points à confirmer`;
- one checkbox per warning;
- an explicit no-issue state.

Preview recalculates readiness and quality without persistence. Publication still
requires the final publication checkbox and the transaction rechecks everything.

## Existing Published Component

This tranche does not modify, withdraw, delete, or replace any component already
published before these guardrails existed. Withdrawal or replacement is a future
workflow.

## Validation

No migration is created. No database write is performed by ordinary tests.

Manual validation is still required before merge:

- coherent propeller without issue;
- frame title reviewed as propeller shows a blocker;
- brand equal to slug shows a blocker;
- material or mount type equal to `1` shows a blocker;
- five identical numeric values show a warning;
- extraction divergence shows a warning;
- unchecked warning prevents publication;
- checked warning allows publication when all else is valid;
- blocker cannot be bypassed;
- preview preserves inputs;
- mobile layout remains usable;
- no server error appears.
