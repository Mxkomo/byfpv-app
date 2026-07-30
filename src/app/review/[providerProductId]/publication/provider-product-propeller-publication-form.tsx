"use client";

import { useActionState, useCallback, useState } from "react";
import { useFormStatus } from "react-dom";
import {
  ProviderProductMarketOfferCard,
  type ProviderProductMarketOfferPresentation,
} from "../../../../features/provider-product-market-offer-presentation/provider-product-market-offer-card";
import type {
  ProviderProductComponentPublicationActionState,
} from "../../../../server/provider-product-component-publication-action";
import type {
  ProviderProductComponentPublicationEvaluationResultFor,
} from "../../../../server/provider-product-component-publication-evaluation";
import type {
  ParsedProviderProductComponentPublicationFormFor,
} from "../../../../server/provider-product-component-publication-form";
import type {
  PropellerPublicationQualityAssessment,
} from "../../../../server/propeller-publication-quality";
import type {
  PropellerProviderProductPublicationDraft,
} from "../../../../server/provider-publication-readiness";
import { ProviderProductComponentPublicationFeedback } from "./provider-product-component-publication-feedback";
import { ProviderProductPublicationTechnicalSummary } from "./provider-product-publication-technical-summary";
import {
  createPropellerPublicationDraftPrefill,
  createPropellerPublicationParsedFormPrefill,
  draftFieldPrefillLabel,
  type PropellerPublicationPrefillValues,
  PUBLICATION_SLUG_HELP,
  resolveProviderProductPublicationFormPrefill,
} from "./provider-product-component-publication-prefill";

type PropellerPublicationAction = (
  state: ProviderProductComponentPublicationActionState,
  formData: FormData,
) => Promise<ProviderProductComponentPublicationActionState>;

type PropellerFieldName =
  | "brand"
  | "model"
  | "slug"
  | "description"
  | "imageUrl"
  | "diameter_inches"
  | "pitch_inches"
  | "blade_count"
  | "shaft_hole_mm"
  | "hub_thickness_mm"
  | "propeller_weight_grams"
  | "material"
  | "mount_type";

type PropellerFormValues = PropellerPublicationPrefillValues;

export type LastSuccessfulPropellerPublicationPreview = Readonly<{
  evaluation:
    ProviderProductComponentPublicationEvaluationResultFor<"propeller">;
  parsedForm:
    ParsedProviderProductComponentPublicationFormFor<"propeller">;
}>;

const EMPTY_VALUES: PropellerFormValues = {
  brand: "",
  model: "",
  slug: "",
  description: "",
  imageUrl: "",
  diameter_inches: "",
  pitch_inches: "",
  blade_count: "",
  shaft_hole_mm: "",
  hub_thickness_mm: "",
  propeller_weight_grams: "",
  material: "",
  mount_type: "",
};

const COMMON_FIELDS = [
  { name: "brand", label: "Marque", inputType: "text" },
  { name: "model", label: "Modèle", inputType: "text" },
  { name: "slug", label: "Slug public", inputType: "text" },
  { name: "description", label: "Description", inputType: "textarea" },
  { name: "imageUrl", label: "Image", inputType: "url" },
] as const satisfies readonly {
  name: PropellerFieldName;
  label: string;
  inputType: "text" | "textarea" | "url";
}[];

const SPECIFICATION_FIELDS = [
  { name: "diameter_inches", label: "Diamètre (in)", inputType: "number" },
  { name: "pitch_inches", label: "Pitch (in)", inputType: "number" },
  { name: "blade_count", label: "Nombre de pales", inputType: "number" },
  { name: "shaft_hole_mm", label: "Trou d'axe (mm)", inputType: "number" },
  {
    name: "hub_thickness_mm",
    label: "Épaisseur du hub (mm)",
    inputType: "number",
  },
  {
    name: "propeller_weight_grams",
    label: "Poids hélice (g)",
    inputType: "number",
  },
  { name: "material", label: "Matériau", inputType: "text" },
  { name: "mount_type", label: "Type de montage", inputType: "text" },
] as const satisfies readonly {
  name: PropellerFieldName;
  label: string;
  inputType: "text" | "number";
}[];

const FIELD_PATH_LABELS = {
  "identity.brand": "Marque",
  "identity.model": "Modèle",
  "identity.slug": "Slug public",
  "identity.description": "Description",
  "identity.imageUrl": "Image",
  "specifications.diameter_inches": "Diamètre",
  "specifications.pitch_inches": "Pitch",
  "specifications.blade_count": "Nombre de pales",
  "specifications.shaft_hole_mm": "Trou d'axe",
  "specifications.hub_thickness_mm": "Épaisseur du hub",
  "specifications.propeller_weight_grams": "Poids hélice",
  "specifications.material": "Matériau",
  "specifications.mount_type": "Type de montage",
} as const satisfies Record<string, string>;

function parsedPropellerForm(
  state: ProviderProductComponentPublicationActionState,
): ParsedProviderProductComponentPublicationFormFor<"propeller"> | null {
  return state.kind === "validated-preview" &&
    state.category === "propeller"
    ? state.parsedForm
    : null;
}

function successfulPropellerPublicationPreview(
  state: ProviderProductComponentPublicationActionState,
): LastSuccessfulPropellerPublicationPreview | null {
  const parsedForm = parsedPropellerForm(state);

  return parsedForm &&
    state.kind === "validated-preview" &&
    state.category === "propeller"
    ? { evaluation: state.evaluation, parsedForm }
    : null;
}

export function resolvePropellerPublicationDisplayedPreview({
  state,
  lastSuccessfulPreview,
  initialEvaluation,
}: Readonly<{
  state: ProviderProductComponentPublicationActionState;
  lastSuccessfulPreview:
    LastSuccessfulPropellerPublicationPreview | null;
  initialEvaluation:
    ProviderProductComponentPublicationEvaluationResultFor<"propeller">;
}>): Readonly<{
  evaluation:
    ProviderProductComponentPublicationEvaluationResultFor<"propeller">;
  parsedForm:
    ParsedProviderProductComponentPublicationFormFor<"propeller"> | null;
}> {
  const currentPreview = successfulPropellerPublicationPreview(state);

  if (currentPreview) {
    return currentPreview;
  }

  if (lastSuccessfulPreview) {
    return lastSuccessfulPreview;
  }

  return { evaluation: initialEvaluation, parsedForm: null };
}

export function hasValidatedPropellerPublicationPreview({
  state,
  lastSuccessfulPreview,
}: Readonly<{
  state: ProviderProductComponentPublicationActionState;
  lastSuccessfulPreview:
    LastSuccessfulPropellerPublicationPreview | null;
}>) {
  return (
    successfulPropellerPublicationPreview(state) !== null ||
    lastSuccessfulPreview !== null
  );
}

export function createPropellerPublicationFormValues(
  state: ProviderProductComponentPublicationActionState,
  initialDraft?: PropellerProviderProductPublicationDraft,
  lastSuccessfulPreview:
    LastSuccessfulPropellerPublicationPreview | null = null,
): PropellerFormValues {
  const parsedForm = parsedPropellerForm(state);

  return resolveProviderProductPublicationFormPrefill({
    currentPreview: parsedForm
      ? createPropellerPublicationParsedFormPrefill(parsedForm)
      : null,
    lastSuccessfulPreview: lastSuccessfulPreview
      ? createPropellerPublicationParsedFormPrefill(
          lastSuccessfulPreview.parsedForm,
        )
      : null,
    scanPrefill: initialDraft
      ? createPropellerPublicationDraftPrefill(initialDraft)
      : EMPTY_VALUES,
  });
}

function draftField(
  draft: PropellerProviderProductPublicationDraft,
  name: PropellerFieldName,
) {
  switch (name) {
    case "brand":
    case "model":
    case "slug":
    case "description":
    case "imageUrl":
      return draft.identity[name];
    case "diameter_inches":
    case "pitch_inches":
    case "blade_count":
    case "shaft_hole_mm":
    case "hub_thickness_mm":
    case "propeller_weight_grams":
    case "material":
    case "mount_type":
      return draft.specifications[name];
  }
}

function fieldStatus(field: ReturnType<typeof draftField>) {
  return draftFieldPrefillLabel(field);
}

function suggestion(field: ReturnType<typeof draftField>) {
  return field.status === "missing" ? null : String(field.value ?? "");
}

function Field({
  name,
  label,
  inputType,
  value,
  draft,
  onChange,
}: Readonly<{
  name: PropellerFieldName;
  label: string;
  inputType: "text" | "number" | "textarea" | "url";
  value: string;
  draft: PropellerProviderProductPublicationDraft;
  onChange: (value: string) => void;
}>) {
  const field = draftField(draft, name);
  const id = `propeller-publication-${name}`;
  const fieldSuggestion = suggestion(field);

  return (
    <div className="rounded-md border border-zinc-200 bg-white p-4">
      <label htmlFor={id} className="text-sm font-semibold text-zinc-800">
        {label}
      </label>
      {inputType === "textarea" ? (
        <textarea
          id={id}
          name={name}
          value={value}
          onChange={(event) => onChange(event.currentTarget.value)}
          rows={4}
          className="mt-2 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 outline-none focus:ring-2 focus:ring-zinc-300"
        />
      ) : (
        <input
          id={id}
          name={name}
          type={inputType}
          step={inputType === "number" ? "any" : undefined}
          value={value}
          onChange={(event) => onChange(event.currentTarget.value)}
          className="mt-2 min-h-10 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 outline-none focus:ring-2 focus:ring-zinc-300"
        />
      )}
      <p className="mt-2 text-xs font-semibold text-zinc-600">
        {fieldStatus(field)}
      </p>
      {fieldSuggestion ? (
        <p className="mt-1 break-words text-xs font-semibold text-zinc-700">
          Suggestion : {fieldSuggestion}
        </p>
      ) : null}
      {name === "slug" ? (
        <p className="mt-2 text-xs leading-5 text-zinc-600">
          {PUBLICATION_SLUG_HELP}
        </p>
      ) : null}
      {field.status === "suggested" &&
      field.requiresHumanConfirmation ? (
        <p className="mt-1 text-xs font-semibold text-amber-800">
          Confirmation humaine nécessaire
        </p>
      ) : null}
      {field.status === "suggested" &&
      field.source === "extracted" &&
      field.evidence ? (
        <p className="mt-1 break-words text-xs text-zinc-600">
          Evidence : {field.evidence}
        </p>
      ) : null}
    </div>
  );
}

function fieldPathLabel(path: string) {
  return (
    Object.entries(FIELD_PATH_LABELS).find(
      ([fieldPath]) => fieldPath === path,
    )?.[1] ?? "Champ du brouillon"
  );
}

function ReadinessSection({
  draft,
}: {
  draft: PropellerProviderProductPublicationDraft;
}) {
  const readiness = draft.readiness;

  return (
    <section className="rounded-md border border-zinc-200 bg-zinc-50 p-4">
      <h2 className="text-xl font-bold tracking-normal text-zinc-950">
        État du brouillon
      </h2>
      <p className="mt-2 text-sm font-semibold text-zinc-800">
        {readiness.status === "ready-for-publication-validation"
          ? "Prêt pour validation de publication"
          : "Brouillon incomplet"}
      </p>
      {readiness.missingFields.length > 0 ? (
        <div className="mt-4">
          <h3 className="text-sm font-bold text-zinc-900">
            Champs manquants
          </h3>
          <ul className="mt-2 list-disc pl-5 text-sm text-zinc-700">
            {readiness.missingFields.map((path) => (
              <li key={path}>{fieldPathLabel(path)}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {readiness.fieldsRequiringHumanConfirmation.length > 0 ? (
        <div className="mt-4">
          <h3 className="text-sm font-bold text-zinc-900">
            Confirmations humaines requises
          </h3>
          <ul className="mt-2 list-disc pl-5 text-sm text-zinc-700">
            {readiness.fieldsRequiringHumanConfirmation.map((path) => (
              <li key={path}>{fieldPathLabel(path)}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {readiness.blockingIssues.length > 0 ? (
        <ul className="mt-4 grid gap-2 text-sm font-semibold text-red-900">
          {readiness.blockingIssues.map((issue) => (
            <li key={issue}>{issue}</li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

function QualitySection({
  quality,
  acknowledgedCodes,
  onAcknowledgementChange,
}: Readonly<{
  quality: PropellerPublicationQualityAssessment;
  acknowledgedCodes: readonly string[];
  onAcknowledgementChange: (code: string, checked: boolean) => void;
}>) {
  return (
    <section className="rounded-md border border-zinc-200 bg-white p-4">
      <h2 className="text-xl font-bold tracking-normal text-zinc-950">
        Qualité de la publication
      </h2>
      {quality.blockers.length > 0 ? (
        <div className="mt-4 rounded-md border border-red-200 bg-red-50 p-3">
          <h3 className="text-sm font-bold text-red-950">
            Corrections obligatoires
          </h3>
          <ul className="mt-2 grid gap-2 text-sm text-red-950">
            {quality.blockers.map((issue) => (
              <li key={issue.code}>{issue.message}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {quality.warnings.length > 0 ? (
        <div className="mt-4 rounded-md border border-amber-200 bg-amber-50 p-3">
          <h3 className="text-sm font-bold text-amber-950">
            Points à confirmer
          </h3>
          <ul className="mt-2 grid gap-3 text-sm text-amber-950">
            {quality.warnings.map((issue) => {
              const id = `propeller-quality-warning-${issue.code}`;

              return (
                <li key={issue.code}>
                  <p className="font-semibold">{issue.message}</p>
                  <div className="mt-2">
                    <input
                      id={id}
                      type="checkbox"
                      name="qualityWarningAcknowledgement"
                      value={issue.code}
                      checked={acknowledgedCodes.includes(issue.code)}
                      onChange={(event) =>
                        onAcknowledgementChange(
                          issue.code,
                          event.currentTarget.checked,
                        )
                      }
                      className="h-4 w-4 rounded border-zinc-400"
                    />
                    <label
                      htmlFor={id}
                      className="ml-2 align-middle font-semibold"
                    >
                      Je confirme avoir vérifié ce point.
                    </label>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
      <p className="mt-4 text-sm font-semibold text-zinc-700">
        {quality.canPublish
          ? "La publication peut être confirmée."
          : "La publication reste bloquée."}
      </p>
    </section>
  );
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

export function ProviderProductPropellerPublicationForm({
  action,
  initialState,
  initialEvaluation,
  marketOffer,
  structuredSourceRevision = 1,
}: Readonly<{
  action: PropellerPublicationAction;
  initialState: ProviderProductComponentPublicationActionState;
  initialEvaluation:
    ProviderProductComponentPublicationEvaluationResultFor<"propeller">;
  marketOffer: ProviderProductMarketOfferPresentation;
  structuredSourceRevision?: number | null;
}>) {
  const initialValues = createPropellerPublicationFormValues(
    initialState,
    initialEvaluation.draft,
  );
  const [lastSuccessfulPreview, setLastSuccessfulPreview] =
    useState<LastSuccessfulPropellerPublicationPreview | null>(() =>
      successfulPropellerPublicationPreview(initialState),
    );
  const [values, setValues] = useState(initialValues);
  const [acknowledgedCodes, setAcknowledgedCodes] = useState<
    readonly string[]
  >(
    () =>
      parsedPropellerForm(initialState)?.executionArguments.input
        .acknowledgedQualityWarningCodes ?? [],
  );
  const actionWithPreviewMemory = useCallback(
    async (
      previousState: ProviderProductComponentPublicationActionState,
      formData: FormData,
    ) => {
      const nextState = await action(previousState, formData);
      const successfulPreview =
        successfulPropellerPublicationPreview(nextState);

      if (successfulPreview) {
        setLastSuccessfulPreview(successfulPreview);
        setValues(
          createPropellerPublicationParsedFormPrefill(
            successfulPreview.parsedForm,
          ),
        );
        setAcknowledgedCodes(
          successfulPreview.parsedForm.executionArguments.input
            .acknowledgedQualityWarningCodes ?? [],
        );
      }

      return nextState;
    },
    [action],
  );
  const [state, formAction] = useActionState(
    actionWithPreviewMemory,
    initialState,
  );
  const displayedPreview = resolvePropellerPublicationDisplayedPreview({
    state,
    lastSuccessfulPreview,
    initialEvaluation,
  });
  const hasValidatedPreview = hasValidatedPropellerPublicationPreview({
    state,
    lastSuccessfulPreview,
  });
  const evaluation = displayedPreview.evaluation;

  if (state.kind === "published") {
    return <ProviderProductComponentPublicationFeedback state={state} />;
  }

  return (
    <form
      action={formAction}
      autoComplete="off"
      className="flex flex-col gap-6"
    >
      {structuredSourceRevision !== null ? (
        <input
          type="hidden"
          name="structuredSourceRevision"
          value={structuredSourceRevision}
        />
      ) : null}
      <ProviderProductComponentPublicationFeedback state={state} />
      <ProviderProductMarketOfferCard offer={marketOffer} />
      <ReadinessSection draft={evaluation.draft} />
      <QualitySection
        quality={evaluation.quality}
        acknowledgedCodes={acknowledgedCodes}
        onAcknowledgementChange={(code, checked) =>
          setAcknowledgedCodes((current) =>
            checked
              ? [...new Set([...current, code])]
              : current.filter((currentCode) => currentCode !== code),
          )
        }
      />

      <section className="rounded-md border border-zinc-200 bg-zinc-50 p-4">
        <h2 className="text-xl font-bold tracking-normal text-zinc-950">
          Identité publique
        </h2>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {COMMON_FIELDS.map((field) => (
            <Field
              key={field.name}
              {...field}
              value={values[field.name]}
              draft={evaluation.draft}
              onChange={(value) =>
                setValues((current) => ({
                  ...current,
                  [field.name]: value,
                }))
              }
            />
          ))}
        </div>
      </section>

      <ProviderProductPublicationTechnicalSummary
        fields={SPECIFICATION_FIELDS}
        values={values as unknown as Readonly<Record<string, unknown>>}
        structuredSourceRevision={structuredSourceRevision}
      />

      <section className="rounded-md border border-zinc-200 bg-white p-4">
        <h2 className="text-xl font-bold tracking-normal text-zinc-950">
          Publication
        </h2>
        <p className="mt-2 text-sm font-semibold text-zinc-700">
          Cette action crée l&apos;hélice dans le catalogue public. Vérifiez la
          preview et confirmez les avertissements avant de publier.
        </p>
        <div className="mt-4 rounded-md border border-amber-200 bg-amber-50 p-3">
          <input
            id="confirm-propeller-publication"
            name="confirmPublication"
            type="checkbox"
            value="on"
            className="h-4 w-4 rounded border-zinc-400"
          />
          <label
            htmlFor="confirm-propeller-publication"
            className="ml-2 align-middle text-sm font-semibold text-amber-950"
          >
            Je confirme la création et la publication de cette hélice dans le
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
          label="Publier le composant"
          pendingLabel="Publication en cours"
          disabled={
            structuredSourceRevision === null ||
            !hasValidatedPreview ||
            !evaluation.quality.canPublish
          }
          primary
        />
      </div>
    </form>
  );
}
