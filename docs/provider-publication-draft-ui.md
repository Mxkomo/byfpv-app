# Provider Publication Draft UI

This tranche adds an internal UI for previewing a provider product publication
draft.

It does not publish, create `public.components`, persist overrides, update
provider products, update spec extractions, read market offers, or create
migrations.

## Route

The internal route is:

```text
/review/[providerProductId]/publication
```

It is protected by the same `PROVIDER_PRODUCT_REVIEW_UI_ENABLED=1` feature gate
as `/review`.

The route is not added to public navigation.

## Eligibility

The UI supports only:

- `review_status = approved`;
- `reviewed_category = propeller`.

The review detail page shows `Préparer la publication` only for eligible
provider products. Direct access for an unsupported product renders a safe
internal message instead of a raw error.

## Server-Side Loading

The page uses the existing server-side loader:

```text
loadPropellerPublicationReadinessDraft(...)
```

The loader uses the read-only PostgreSQL readiness repository and the existing
pure mapper. The React page does not query private tables directly.

The review runtime now reuses one shared `Sql` connection for both review reads
and readiness reads.

## Server Action

`previewPropellerPublicationDraftAction` is read-only.

It:

- checks the review UI gate through the shared runtime;
- parses form values strictly;
- builds `PropellerPublicationDraftOverrides`;
- calls the existing readiness loader;
- returns a safe serializable UI state.

It never calls `changeProviderProductPublication`, never writes publication
rows, and never creates a public component.

## Form

The form edits:

- brand;
- model;
- slug;
- description;
- image URL;
- all eight propeller specification fields.

Suggested extracted or derived values are prefilled in inputs, but they are still
shown as suggestions. Submitting the form is the explicit human confirmation
step for the values sent as overrides.

## Sources And Confidence

Each field displays:

- source label: confirmed human, extracted suggestion, derived suggestion, or
  missing;
- confidence label for extracted fields;
- evidence text when available;
- variant-sensitive badge when applicable.

Evidence is rendered as escaped React text only. Raw payload is never displayed.

## Readiness

The page shows:

- `Brouillon incomplet`;
- or `Prêt pour validation de publication`.

`ready-for-publication-validation` does not mean published and does not create
anything in the catalog. A future transaction must still verify category rows,
slug uniqueness, constraints, and publication state.

## Overrides

Overrides are not persisted.

Recalculating the draft updates only the current UI state. A full refresh returns
to the draft loaded from PostgreSQL and extraction data.

## Price

`priceCents` remains `null`.

The UI does not read or display the global provider historical price. Future
public prices will come from market offers for the active market, without local
FX conversion.

## Safety

The browser never reads the private schema directly. The UI does not expose:

- `DATABASE_URL`;
- raw payload;
- full snapshots;
- global provider prices;
- market offers;
- secrets.

## Visual Validation

Before merge, manually run the app and verify:

- `/review/[providerProductId]`;
- `/review/[providerProductId]/publication`.

Use an approved propeller provider product to verify the link, prefilled
suggestions, recalculation, readiness counts, and absence of publish actions.
