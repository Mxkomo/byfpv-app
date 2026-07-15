# Provider Publication Readiness Draft

This tranche adds a pure in-memory readiness draft for turning an approved
provider product into a future public catalog component.

It does not write to PostgreSQL, create `public.components`, call the publication
mutation, create migrations, or change any UI.

## Scope

Only `propeller` is supported.

The other builder categories remain explicitly unsupported until their mappings,
variant risks, required catalog fields, and human confirmation rules are defined.

## Draft Fields

Draft fields use a discriminated union:

- `suggested` + `extracted`: value from spec extraction, with confidence,
  evidence, variant sensitivity, and human confirmation state.
- `confirmed` + `human`: explicit human override.
- `suggested` + `derived`: deterministic suggestion from a safe provider field.
- `missing`: no usable value.

Human values do not carry extraction confidence or evidence. Derived values do
not pretend to be extracted. Missing values are explicit.

## Preconditions

A propeller draft can be prepared only when:

- the provider product id is non-empty;
- `review_status` is `approved`;
- `reviewed_category` is `propeller`.

Preparing a draft is not publication. The future publication transaction will
still need to resolve the real catalog category row, check slug uniqueness, create
or link `public.components`, and call the publication foundation.

## Extraction V2

The mapper accepts only `spec-rules-v2` extraction for category `propeller`.

The current propeller extraction can suggest:

- `diameterIn` -> `diameter_inches`;
- `pitchIn` -> `pitch_inches`;
- `bladeCount` -> `blade_count`.

If extraction is absent, these fields are missing. If the extraction category or
version is incompatible, the mapper fails with a safe business error.

## Confidence

`high` can prefill a suggestion, but it is not automatically confirmed for
propeller fields because the extracted propeller values are variant-sensitive.

`medium` remains a suggestion and requires human confirmation.

`low` is reported in `lowConfidenceFields` and must never become a final public
spec silently.

## Variant Sensitivity

AliExpress propellers can vary by SKU. The current variant-sensitive fields are:

- `diameter_inches`;
- `pitch_inches`;
- `blade_count`.

These fields require explicit human confirmation even when extraction confidence
is `high`.

## Human Overrides

Overrides are explicit and validated:

- `brand`;
- `model`;
- `slug`;
- nullable `description`;
- nullable `imageUrl`;
- propeller specs.

Spec overrides are checked against the real catalog
`PropellerSpecificationsSchema`. An override replaces an extracted suggestion and
is marked as `confirmed` / `human`.

## Identity

`brand` has no reliable structured provider source in this tranche, so it is
missing without a human override.

`model` may use `providerProduct.title` only as a derived suggestion requiring
human confirmation.

`slug` is never generated automatically. A human slug override is validated for
format, but uniqueness is not checked in this pure draft. The draft always sets
`slugUniquenessCheckRequired`.

`description` is nullable and is not filled from the title.

`imageUrl` can use a valid HTTP/HTTPS provider image as a suggestion or a valid
human override. It is nullable and does not block readiness.

## Required Propeller Specs

The strict public catalog propeller schema requires:

- `diameter_inches`;
- `pitch_inches`;
- `blade_count`;
- `shaft_hole_mm`;
- `hub_thickness_mm`;
- `propeller_weight_grams`;
- `material`;
- `mount_type`.

Only the first three can currently be suggested by extraction. The remaining
five fields are human-required in this tranche.

## Readiness

`incomplete` means the draft has missing required fields, pending confirmations,
or low-confidence required values.

`ready-for-publication-validation` means the draft has all required identity and
propeller spec fields as confirmed usable values, no pending confirmations, no
low-confidence final value, and its final specifications pass
`PropellerSpecificationsSchema`.

It does not mean `published`.

## Price

`priceCents` is always `null`.

The draft never reads or copies global provider price fields. Future public
pricing must come from market offers for the active market, without local FX
conversion.

## No Writes

This module is pure. It does not import PostgreSQL repositories, call
`changeProviderProductPublication`, create `public.components`, update provider
publication rows, update market offers, or persist drafts.
