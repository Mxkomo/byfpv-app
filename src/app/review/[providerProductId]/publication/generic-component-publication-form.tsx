"use client";

import { useActionState, useCallback, useState } from "react";
import { useFormStatus } from "react-dom";
import {
  ProviderProductMarketOfferCard,
  type ProviderProductMarketOfferPresentation,
} from "../../../../features/provider-product-market-offer-presentation/provider-product-market-offer-card";
import type {
  GenericPublicationFieldDefinition,
  GenericPublicationQualityAcknowledgement,
  GenericPublicationQualityWarning,
} from "@/server/generic-component-publication";
import type {
  AvailableComponentPublicationCategory,
} from "@/server/component-publication-registry";
import type {
  ProviderProductComponentPublicationActionState,
} from "../../../../server/provider-product-component-publication-action";
import type {
  ProviderProductComponentPublicationEvaluationResultFor,
} from "../../../../server/provider-product-component-publication-evaluation";
import type {
  ParsedProviderProductComponentPublicationFormFor,
} from "../../../../server/provider-product-component-publication-form";
import type { DraftField } from "../../../../server/provider-publication-readiness";
import { ProviderProductComponentPublicationFeedback } from "./provider-product-component-publication-feedback";
import { ProviderProductPublicationTechnicalSummary } from "./provider-product-publication-technical-summary";
import { PUBLICATION_SLUG_HELP } from "./provider-product-component-publication-prefill";
import { formatListFieldValue } from "@/features/catalog/list-field-text";

type Category = AvailableComponentPublicationCategory;

type GenericAction = (
  state: ProviderProductComponentPublicationActionState,
  formData: FormData,
) => Promise<ProviderProductComponentPublicationActionState>;

type ParsedForm<K extends Category> = ParsedProviderProductComponentPublicationFormFor<K>;
type Evaluation<K extends Category> = ProviderProductComponentPublicationEvaluationResultFor<K>;
type Draft<K extends Category> = Evaluation<K>["draft"];

type LastSuccessfulPreview<K extends Category> = Readonly<{
  evaluation: Evaluation<K>;
  parsedForm: ParsedForm<K>;
}>;

function draftFieldInitialValue(field: DraftField<unknown>) {
  return field.status === "missing" || field.value === null || field.value === undefined
    ? ""
    : formatListFieldValue(field.value);
}

function createPublicationSlugSuggestion({
  slug,
  brand,
  model,
}: Readonly<{
  slug: DraftField<unknown>;
  brand: DraftField<unknown>;
  model: DraftField<unknown>;
}>) {
  const draftSlug = draftFieldInitialValue(slug);

  if (draftSlug) {
    return draftSlug;
  }

  return [draftFieldInitialValue(brand), draftFieldInitialValue(model)]
    .filter(Boolean)
    .join(" ")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

function draftFieldPrefillLabel(field: DraftField<unknown>) {
  switch (field.status) {
    case "confirmed":
      return "Valeur confirmée";
    case "suggested":
      return "Prérempli par le scan — à vérifier";
    case "missing":
      return "Aucune valeur issue du scan";
  }
}

function createFormValuesFromDraft(
  fields: readonly GenericPublicationFieldDefinition[],
  draft: Draft<Category>,
): Record<string, string> {
  const identity = draft.identity as Record<string, DraftField<unknown>>;
  const specifications = draft.specifications as Record<string, DraftField<unknown>>;
  const values: Record<string, string> = {
    brand: draftFieldInitialValue(identity.brand),
    model: draftFieldInitialValue(identity.model),
    slug: createPublicationSlugSuggestion(identity as never),
    description: draftFieldInitialValue(identity.description),
    imageUrl: draftFieldInitialValue(identity.imageUrl),
  };

  for (const field of fields) {
    values[field.name] = draftFieldInitialValue(specifications[field.name]);
  }

  return values;
}

function createFormValuesFromParsedForm(
  fields: readonly GenericPublicationFieldDefinition[],
  parsedForm: ParsedForm<Category>,
): Record<string, string> {
  const overrides = (
    parsedForm as unknown as {
      executionArguments: { input: { overrides: Record<string, unknown> } };
    }
  ).executionArguments.input.overrides;
  const specifications = (overrides.specifications ?? {}) as Record<string, unknown>;
  const values: Record<string, string> = {
    brand: (overrides.brand as string | undefined) ?? "",
    model: (overrides.model as string | undefined) ?? "",
    slug: (overrides.slug as string | undefined) ?? "",
    description: (overrides.description as string | undefined) ?? "",
    imageUrl: (overrides.imageUrl as string | undefined) ?? "",
  };

  for (const field of fields) {
    const raw = specifications[field.name];
    values[field.name] = formatListFieldValue(raw);
  }

  return values;
}

function createQualityAcknowledgementValue(warning: GenericPublicationQualityWarning) {
  return JSON.stringify({
    code: warning.code,
    fingerprint: warning.fingerprint,
  } satisfies GenericPublicationQualityAcknowledgement);
}

function SubmitButton({
  intent,
  label,
  pendingLabel,
  disabled = false,
  primary = false,
}: Readonly<{
  intent: "preview" | "publish";
  label: string;
  pendingLabel: string;
  disabled?: boolean;
  primary?: boolean;
}>) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      name="intent"
      value={intent}
      disabled={pending || disabled}
      className={`min-h-10 rounded-md border px-4 py-2 text-sm font-semibold outline-none focus:ring-2 focus:ring-zinc-300 disabled:cursor-not-allowed disabled:border-zinc-300 disabled:bg-zinc-200 disabled:text-zinc-600 ${
        primary
          ? "border-zinc-950 bg-zinc-950 text-white hover:bg-white hover:text-zinc-950"
          : "border-zinc-950 bg-white text-zinc-950 hover:bg-zinc-950 hover:text-white"
      }`}
    >
      {pending ? pendingLabel : label}
    </button>
  );
}

export function GenericComponentPublicationForm<K extends Category>({
  category,
  categoryDisplayName,
  fields,
  action,
  initialState,
  initialEvaluation,
  marketOffer,
  structuredSourceRevision = 1,
}: Readonly<{
  category: K;
  categoryDisplayName: string;
  fields: readonly GenericPublicationFieldDefinition[];
  action: GenericAction;
  initialState: ProviderProductComponentPublicationActionState;
  initialEvaluation: Evaluation<K>;
  marketOffer: ProviderProductMarketOfferPresentation;
  structuredSourceRevision?: number | null;
}>) {
  const parsedFormOf = useCallback(
    (state: ProviderProductComponentPublicationActionState): ParsedForm<K> | null =>
      state.kind === "validated-preview" && state.category === category
        ? (state.parsedForm as ParsedForm<K>)
        : null,
    [category],
  );
  const successfulPreviewOf = useCallback(
    (state: ProviderProductComponentPublicationActionState): LastSuccessfulPreview<K> | null => {
      const parsedForm = parsedFormOf(state);
      return parsedForm && state.kind === "validated-preview" && state.category === category
        ? { evaluation: state.evaluation as Evaluation<K>, parsedForm }
        : null;
    },
    [category, parsedFormOf],
  );

  const initialValues = createFormValuesFromDraft(fields, initialEvaluation.draft as Draft<Category>);
  const initialPreview = successfulPreviewOf(initialState);
  const [values, setValues] = useState(initialValues);
  const [lastSuccessfulPreview, setLastSuccessfulPreview] =
    useState<LastSuccessfulPreview<K> | null>(initialPreview);
  const [previewIsCurrent, setPreviewIsCurrent] = useState(initialPreview !== null);
  const [acknowledgedWarnings, setAcknowledgedWarnings] = useState<
    readonly GenericPublicationQualityAcknowledgement[]
  >(
    () =>
      ((parsedFormOf(initialState) as unknown as {
        executionArguments: { input: { acknowledgedQualityWarnings?: readonly GenericPublicationQualityAcknowledgement[] } };
      } | null)?.executionArguments.input.acknowledgedQualityWarnings) ?? [],
  );

  const actionWithPreviewMemory = useCallback(
    async (
      previousState: ProviderProductComponentPublicationActionState,
      formData: FormData,
    ) => {
      const nextState = await action(previousState, formData);
      const successfulPreview = successfulPreviewOf(nextState);

      if (successfulPreview) {
        setLastSuccessfulPreview(successfulPreview);
        setPreviewIsCurrent(true);
        setValues(
          createFormValuesFromParsedForm(fields, successfulPreview.parsedForm as ParsedForm<Category>),
        );
        setAcknowledgedWarnings(
          ((successfulPreview.parsedForm as unknown as {
            executionArguments: { input: { acknowledgedQualityWarnings?: readonly GenericPublicationQualityAcknowledgement[] } };
          }).executionArguments.input.acknowledgedQualityWarnings) ?? [],
        );
      }

      return nextState;
    },
    [action, fields, successfulPreviewOf],
  );
  const [state, formAction] = useActionState(actionWithPreviewMemory, initialState);

  const displayedPreview =
    successfulPreviewOf(state) ??
    lastSuccessfulPreview ?? { evaluation: initialEvaluation, parsedForm: null };
  const hasValidatedPreview =
    previewIsCurrent && (successfulPreviewOf(state) !== null || lastSuccessfulPreview !== null);
  const evaluation = displayedPreview.evaluation;
  const draft = evaluation.draft as Draft<Category>;
  const quality = (evaluation as unknown as { quality: {
    blockers: readonly { code: string; fields: readonly string[]; message: string }[];
    warnings: readonly GenericPublicationQualityWarning[];
    acknowledgedWarnings: readonly GenericPublicationQualityWarning[];
    unacknowledgedWarnings: readonly GenericPublicationQualityWarning[];
    staleAcknowledgements: readonly GenericPublicationQualityAcknowledgement[];
    canProceedToPublicationValidation: boolean;
  } }).quality;
  const readiness = (draft as unknown as { readiness: {
    status: string;
    missingFields: readonly string[];
    fieldsRequiringHumanConfirmation: readonly string[];
    lowConfidenceFields: readonly string[];
    variantSensitiveFields: readonly string[];
    blockingIssues: readonly string[];
  } }).readiness;
  const identity = (draft as unknown as { identity: Record<string, DraftField<unknown>> }).identity;
  const specifications = (
    draft as unknown as { specifications: Record<string, DraftField<unknown>> }
  ).specifications;

  if (state.kind === "published") {
    return <ProviderProductComponentPublicationFeedback state={state} />;
  }

  const updateValue = (name: string, value: string) => {
    setPreviewIsCurrent(false);
    setValues((current) => ({ ...current, [name]: value }));
  };

  const identityFields: readonly Readonly<{
    name: "brand" | "model" | "slug" | "description" | "imageUrl";
    label: string;
    inputType: "text" | "textarea" | "url";
  }>[] = [
    { name: "brand", label: "Marque", inputType: "text" },
    { name: "model", label: "Modèle", inputType: "text" },
    { name: "slug", label: "Slug public", inputType: "text" },
    { name: "description", label: "Description", inputType: "textarea" },
    { name: "imageUrl", label: "URL de l'image", inputType: "url" },
  ];

  return (
    <form action={formAction} autoComplete="off" className="flex flex-col gap-6">
      {structuredSourceRevision !== null ? (
        <input type="hidden" name="structuredSourceRevision" value={structuredSourceRevision} />
      ) : null}
      <ProviderProductComponentPublicationFeedback state={state} />
      <ProviderProductMarketOfferCard offer={marketOffer} />

      <section className="rounded-md border border-zinc-200 bg-zinc-50 p-4">
        <h2 className="text-xl font-bold tracking-normal text-zinc-950">État du brouillon</h2>
        <p className="mt-2 text-sm font-semibold text-zinc-800">
          {readiness.status === "ready-for-publication-validation"
            ? "Prêt pour la validation de publication"
            : "Brouillon incomplet"}
        </p>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {[
            ["Champs manquants", readiness.missingFields],
            ["Confirmations humaines requises", readiness.fieldsRequiringHumanConfirmation],
            ["Champs à faible confiance", readiness.lowConfidenceFields],
            ["Variantes à vérifier", readiness.variantSensitiveFields],
          ].map(([title, list]) => (
            <div key={title as string}>
              <h3 className="text-sm font-bold text-zinc-800">{title}</h3>
              {(list as readonly string[]).length > 0 ? (
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-zinc-700">
                  {(list as readonly string[]).map((value) => (
                    <li key={value}>{value}</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm text-zinc-600">Aucun</p>
              )}
            </div>
          ))}
        </div>
        {readiness.blockingIssues.length > 0 ? (
          <div className="mt-4">
            <h3 className="text-sm font-bold text-red-900">Blocages du brouillon</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-red-900">
              {readiness.blockingIssues.map((issue) => (
                <li key={issue}>{issue}</li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>

      <section className="rounded-md border border-zinc-200 bg-white p-4">
        <h2 className="text-xl font-bold tracking-normal text-zinc-950">
          Qualité de la publication
        </h2>
        {quality.blockers.length > 0 ? (
          <div className="mt-4 rounded-md border border-red-200 bg-red-50 p-3">
            <h3 className="text-sm font-bold text-red-950">Corrections obligatoires</h3>
            <ul className="mt-2 grid gap-2 text-sm text-red-950">
              {quality.blockers.map((issue) => (
                <li key={`${issue.code}-${issue.fields.join("-")}`}>{issue.message}</li>
              ))}
            </ul>
          </div>
        ) : null}
        {quality.warnings.length > 0 ? (
          <div className="mt-4 rounded-md border border-amber-200 bg-amber-50 p-3">
            <h3 className="text-sm font-bold text-amber-950">Avertissements à reconnaître</h3>
            <ul className="mt-2 grid gap-3 text-sm text-amber-950">
              {quality.warnings.map((warning) => {
                const acknowledgement = {
                  code: warning.code,
                  fingerprint: warning.fingerprint,
                } satisfies GenericPublicationQualityAcknowledgement;
                const checked = acknowledgedWarnings.some(
                  (candidate) =>
                    candidate.code === acknowledgement.code &&
                    candidate.fingerprint === acknowledgement.fingerprint,
                );
                const id = `generic-quality-warning-${warning.code}-${warning.fingerprint}`;

                return (
                  <li key={`${warning.code}-${warning.fingerprint}`}>
                    <p className="font-semibold">{warning.message}</p>
                    <div className="mt-2">
                      <input
                        id={id}
                        type="checkbox"
                        name="qualityWarningAcknowledgement"
                        value={createQualityAcknowledgementValue(warning)}
                        checked={checked}
                        onChange={(event) => {
                          setPreviewIsCurrent(false);
                          setAcknowledgedWarnings((current) =>
                            event.currentTarget.checked
                              ? [
                                  ...current.filter(
                                    (candidate) =>
                                      candidate.code !== acknowledgement.code ||
                                      candidate.fingerprint !== acknowledgement.fingerprint,
                                  ),
                                  acknowledgement,
                                ]
                              : current.filter(
                                  (candidate) =>
                                    candidate.code !== acknowledgement.code ||
                                    candidate.fingerprint !== acknowledgement.fingerprint,
                                ),
                          );
                        }}
                        className="h-4 w-4 rounded border-zinc-400"
                      />
                      <label htmlFor={id} className="ml-2 align-middle font-semibold">
                        Je confirme avoir vérifié cet avertissement.
                      </label>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}
        {[
          ["Avertissements reconnus", quality.acknowledgedWarnings.map((w) => w.message)],
          ["Avertissements non reconnus", quality.unacknowledgedWarnings.map((w) => w.message)],
        ].map(([title, messages]) => (
          <div className="mt-4" key={title as string}>
            <h3 className="text-sm font-bold text-zinc-800">{title}</h3>
            {(messages as readonly string[]).length > 0 ? (
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-zinc-700">
                {(messages as readonly string[]).map((message) => (
                  <li key={message}>{message}</li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-zinc-600">Aucun</p>
            )}
          </div>
        ))}
        <p className="mt-4 text-sm font-semibold text-zinc-700">
          {quality.canProceedToPublicationValidation
            ? "La publication peut être confirmée."
            : "La publication reste bloquée."}
        </p>
      </section>

      <section className="rounded-md border border-zinc-200 bg-zinc-50 p-4">
        <h2 className="text-xl font-bold tracking-normal text-zinc-950">Identité publique</h2>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {identityFields.map((field) => {
            const id = `generic-publication-${field.name}`;
            const sourceField = identity[field.name];
            const value = values[field.name] ?? "";

            return (
              <div key={field.name} className="rounded-md border border-zinc-200 bg-white p-4">
                <label htmlFor={id} className="text-sm font-semibold text-zinc-800">
                  {field.label}
                </label>
                {field.inputType === "textarea" ? (
                  <textarea
                    id={id}
                    name={field.name}
                    value={value}
                    rows={4}
                    onChange={(event) => updateValue(field.name, event.currentTarget.value)}
                    className="mt-2 min-h-10 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 outline-none focus:ring-2 focus:ring-zinc-300"
                  />
                ) : (
                  <input
                    id={id}
                    name={field.name}
                    type={field.inputType}
                    value={value}
                    onChange={(event) => updateValue(field.name, event.currentTarget.value)}
                    className="mt-2 min-h-10 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 outline-none focus:ring-2 focus:ring-zinc-300"
                  />
                )}
                {field.name === "slug" ? (
                  <p className="mt-2 text-xs leading-5 text-zinc-600">{PUBLICATION_SLUG_HELP}</p>
                ) : null}
                <p className="mt-2 text-xs font-semibold text-zinc-600">
                  {draftFieldPrefillLabel(sourceField)}
                </p>
                {sourceField.status === "suggested" ? (
                  <p className="mt-1 break-words text-xs text-zinc-600">
                    Suggestion : {String(sourceField.value ?? "")}
                  </p>
                ) : null}
                {field.name === "imageUrl" ? (
                  value ? (
                    <div
                      role="img"
                      aria-label={`Aperçu de l'image ${categoryDisplayName}`}
                      className="mt-3 aspect-video w-full rounded-md border border-zinc-200 bg-zinc-100 bg-contain bg-center bg-no-repeat"
                      style={{ backgroundImage: `url("${value}")` }}
                    />
                  ) : (
                    <p className="mt-3 text-sm text-zinc-600">Aucune image</p>
                  )
                ) : null}
              </div>
            );
          })}
        </div>
      </section>

      <section className="rounded-md border border-zinc-200 bg-zinc-50 p-4">
        <h2 className="text-xl font-bold tracking-normal text-zinc-950">Caractéristiques</h2>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {fields.map((field) => {
            const id = `generic-publication-${field.name}`;
            const sourceField = specifications[field.name];
            const value = values[field.name] ?? "";

            return (
              <div key={field.name} className="rounded-md border border-zinc-200 bg-white p-4">
                <label htmlFor={id} className="text-sm font-semibold text-zinc-800">
                  {field.label}
                </label>
                {field.inputType === "boolean" ? (
                  <select
                    id={id}
                    name={field.name}
                    value={value}
                    onChange={(event) => updateValue(field.name, event.currentTarget.value)}
                    className="mt-2 min-h-10 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 outline-none focus:ring-2 focus:ring-zinc-300"
                  >
                    <option value="">{field.nullable ? "Non communiqué" : "Sélectionner"}</option>
                    <option value="true">Oui</option>
                    <option value="false">Non</option>
                  </select>
                ) : (
                  <div className={field.unit ? "flex items-center gap-2" : undefined}>
                    <input
                      id={id}
                      name={field.name}
                      type={field.inputType === "number" ? "number" : "text"}
                      step={field.inputType === "number" ? "any" : undefined}
                      value={value}
                      onChange={(event) => updateValue(field.name, event.currentTarget.value)}
                      className="mt-2 min-h-10 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 outline-none focus:ring-2 focus:ring-zinc-300"
                    />
                    {field.unit ? (
                      <span className="mt-2 text-sm font-semibold text-zinc-600">{field.unit}</span>
                    ) : null}
                  </div>
                )}
                <p className="mt-2 text-xs font-semibold text-zinc-600">
                  {draftFieldPrefillLabel(sourceField)}
                </p>
                {sourceField.status === "suggested" ? (
                  <p className="mt-1 break-words text-xs text-zinc-600">
                    Suggestion : {String(sourceField.value ?? "")}
                  </p>
                ) : null}
              </div>
            );
          })}
        </div>
      </section>

      <ProviderProductPublicationTechnicalSummary
        fields={fields.map((field) => ({
          name: field.name,
          label: field.label,
          inputType:
            field.inputType === "boolean" || field.inputType === "list"
              ? ("text" as const)
              : field.inputType,
          unit: field.unit,
        }))}
        values={values}
        structuredSourceRevision={structuredSourceRevision}
      />

      <section className="rounded-md border border-zinc-200 bg-white p-4">
        <h2 className="text-xl font-bold tracking-normal text-zinc-950">Publication</h2>
        <p className="mt-2 text-sm font-semibold text-zinc-700">
          Vérifiez la preview et reconnaissez les avertissements avant de publier {categoryDisplayName}.
        </p>
        <div className="mt-4 rounded-md border border-amber-200 bg-amber-50 p-3">
          <input
            id="confirm-generic-publication"
            name="confirmPublication"
            type="checkbox"
            value="on"
            className="h-4 w-4 rounded border-zinc-400"
          />
          <label
            htmlFor="confirm-generic-publication"
            className="ml-2 align-middle text-sm font-semibold text-amber-950"
          >
            Je confirme la création et la publication de {categoryDisplayName} dans le
            catalogue public.
          </label>
        </div>
      </section>

      <div className="flex flex-col gap-2 sm:flex-row">
        <SubmitButton
          intent="preview"
          label="Recalculer la preview"
          pendingLabel="Recalcul en cours"
          disabled={structuredSourceRevision === null}
        />
        <SubmitButton
          intent="publish"
          label={`Publier ${categoryDisplayName}`}
          pendingLabel="Publication en cours"
          disabled={
            structuredSourceRevision === null ||
            !hasValidatedPreview ||
            !quality.canProceedToPublicationValidation
          }
          primary
        />
      </div>
    </form>
  );
}
