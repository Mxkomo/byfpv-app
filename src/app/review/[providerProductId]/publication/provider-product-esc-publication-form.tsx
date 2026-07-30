"use client";

import { useActionState, useCallback, useState } from "react";
import { useFormStatus } from "react-dom";
import {
  ProviderProductMarketOfferCard,
  type ProviderProductMarketOfferPresentation,
} from "../../../../features/provider-product-market-offer-presentation/provider-product-market-offer-card";
import type {
  EscPublicationQualityAcknowledgement,
  EscPublicationQualityWarning,
} from "../../../../server/esc-publication-quality";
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
  EscProviderProductPublicationDraft,
  DraftField,
} from "../../../../server/provider-publication-readiness";
import { ProviderProductComponentPublicationFeedback } from "./provider-product-component-publication-feedback";
import { ProviderProductPublicationTechnicalSummary } from "./provider-product-publication-technical-summary";
import {
  createEscPublicationDraftPrefill,
  createEscPublicationParsedFormPrefill,
  draftFieldPrefillLabel,
  type EscPublicationPrefillValues,
  PUBLICATION_SLUG_HELP,
  resolveProviderProductPublicationFormPrefill,
} from "./provider-product-component-publication-prefill";

type EscPublicationAction = (
  state: ProviderProductComponentPublicationActionState,
  formData: FormData,
) => Promise<ProviderProductComponentPublicationActionState>;

type EscIdentityFieldName =
  | "brand"
  | "model"
  | "slug"
  | "description"
  | "imageUrl";

type EscSpecificationFieldName =
  | "esc_type"
  | "motor_output_count"
  | "continuous_current_amps"
  | "burst_current_amps"
  | "min_battery_cells"
  | "max_battery_cells"
  | "mount_pattern_mm"
  | "firmware"
  | "power_connector_type"
  | "esc_weight_grams";

type EscFieldName =
  | EscIdentityFieldName
  | EscSpecificationFieldName;

type EscFieldDefinition = Readonly<{
  name: EscFieldName;
  label: string;
  inputType: "text" | "number" | "textarea" | "url";
  unit?: "A" | "S" | "g";
  min?: string;
  step?: string;
}>;

export type LastSuccessfulEscPublicationPreview = Readonly<{
  evaluation:
    ProviderProductComponentPublicationEvaluationResultFor<"esc">;
  parsedForm:
    ParsedProviderProductComponentPublicationFormFor<"esc">;
}>;

const EMPTY_VALUES: EscPublicationPrefillValues = {
  brand: "",
  model: "",
  slug: "",
  description: "",
  imageUrl: "",
  esc_type: "",
  motor_output_count: "",
  continuous_current_amps: "",
  burst_current_amps: "",
  min_battery_cells: "",
  max_battery_cells: "",
  mount_pattern_mm: "",
  firmware: "",
  power_connector_type: "",
  esc_weight_grams: "",
};

const IDENTITY_FIELDS = [
  { name: "brand", label: "Marque", inputType: "text" },
  { name: "model", label: "Modèle", inputType: "text" },
  { name: "slug", label: "Slug public", inputType: "text" },
  { name: "description", label: "Description", inputType: "textarea" },
  { name: "imageUrl", label: "URL de l'image", inputType: "url" },
] as const satisfies readonly EscFieldDefinition[];

const SPECIFICATION_FIELDS = [
  { name: "esc_type", label: "Type d'ESC", inputType: "text" },
  {
    name: "motor_output_count",
    label: "Nombre de sorties moteur",
    inputType: "number",
    min: "1",
    step: "1",
  },
  {
    name: "continuous_current_amps",
    label: "Courant continu",
    inputType: "number",
    unit: "A",
    min: "0.01",
    step: "any",
  },
  {
    name: "burst_current_amps",
    label: "Courant en pointe",
    inputType: "number",
    unit: "A",
    min: "0.01",
    step: "any",
  },
  {
    name: "min_battery_cells",
    label: "Nombre minimal de cellules",
    inputType: "number",
    unit: "S",
    min: "1",
    step: "1",
  },
  {
    name: "max_battery_cells",
    label: "Nombre maximal de cellules",
    inputType: "number",
    unit: "S",
    min: "1",
    step: "1",
  },
  { name: "mount_pattern_mm", label: "Entraxe de montage", inputType: "text" },
  { name: "firmware", label: "Firmware", inputType: "text" },
  {
    name: "power_connector_type",
    label: "Connecteur d'alimentation",
    inputType: "text",
  },
  {
    name: "esc_weight_grams",
    label: "Poids",
    inputType: "number",
    unit: "g",
    min: "0.01",
    step: "any",
  },
] as const satisfies readonly EscFieldDefinition[];

const ESC_FIELD_LABELS: Readonly<Record<string, string>> = {
  "identity.brand": "Marque",
  "identity.model": "Modèle",
  "identity.slug": "Slug public",
  "identity.description": "Description",
  "identity.imageUrl": "URL de l'image",
  "specifications.esc_type": "Type d'ESC",
  "specifications.motor_output_count": "Nombre de sorties moteur",
  "specifications.continuous_current_amps": "Courant continu",
  "specifications.burst_current_amps": "Courant en pointe",
  "specifications.min_battery_cells": "Nombre minimal de cellules",
  "specifications.max_battery_cells": "Nombre maximal de cellules",
  "specifications.mount_pattern_mm": "Entraxe de montage",
  "specifications.firmware": "Firmware",
  "specifications.power_connector_type": "Connecteur d'alimentation",
  "specifications.esc_weight_grams": "Poids",
};

const ESC_WARNING_LABELS = {
  "missing-esc-title-signal":
    "Le titre ne contient pas de signal ESC clair.",
  "classification-unknown":
    "La classification du produit reste incertaine.",
  "confirmed-value-differs-from-extraction":
    "Une valeur confirmée diffère de l'extraction courante.",
} as const;

function parsedEscForm(
  state: ProviderProductComponentPublicationActionState,
): ParsedProviderProductComponentPublicationFormFor<"esc"> | null {
  return state.kind === "validated-preview" &&
    state.category === "esc"
    ? state.parsedForm
    : null;
}

function successfulEscPublicationPreview(
  state: ProviderProductComponentPublicationActionState,
): LastSuccessfulEscPublicationPreview | null {
  const parsedForm = parsedEscForm(state);

  return parsedForm &&
    state.kind === "validated-preview" &&
    state.category === "esc"
    ? { evaluation: state.evaluation, parsedForm }
    : null;
}

export function resolveEscPublicationDisplayedPreview({
  state,
  lastSuccessfulPreview,
  initialEvaluation,
}: Readonly<{
  state: ProviderProductComponentPublicationActionState;
  lastSuccessfulPreview:
    LastSuccessfulEscPublicationPreview | null;
  initialEvaluation:
    ProviderProductComponentPublicationEvaluationResultFor<"esc">;
}>) {
  return (
    successfulEscPublicationPreview(state) ??
    lastSuccessfulPreview ?? {
      evaluation: initialEvaluation,
      parsedForm: null,
    }
  );
}

export function hasValidatedEscPublicationPreview({
  state,
  lastSuccessfulPreview,
  previewIsCurrent,
}: Readonly<{
  state: ProviderProductComponentPublicationActionState;
  lastSuccessfulPreview:
    LastSuccessfulEscPublicationPreview | null;
  previewIsCurrent: boolean;
}>) {
  return (
    previewIsCurrent &&
    (successfulEscPublicationPreview(state) !== null ||
      lastSuccessfulPreview !== null)
  );
}

export function createEscPublicationFormValues(
  state: ProviderProductComponentPublicationActionState,
  initialDraft?: EscProviderProductPublicationDraft,
  lastSuccessfulPreview:
    LastSuccessfulEscPublicationPreview | null = null,
) {
  const parsedForm = parsedEscForm(state);

  return resolveProviderProductPublicationFormPrefill({
    currentPreview: parsedForm
      ? createEscPublicationParsedFormPrefill(parsedForm)
      : null,
    lastSuccessfulPreview: lastSuccessfulPreview
      ? createEscPublicationParsedFormPrefill(
          lastSuccessfulPreview.parsedForm,
        )
      : null,
    scanPrefill: initialDraft
      ? createEscPublicationDraftPrefill(initialDraft)
      : EMPTY_VALUES,
  });
}

export function createEscQualityAcknowledgementValue(
  warning: EscPublicationQualityWarning,
) {
  return JSON.stringify({
    code: warning.code,
    fingerprint: warning.fingerprint,
  } satisfies EscPublicationQualityAcknowledgement);
}

function draftField(
  draft: EscProviderProductPublicationDraft,
  name: EscFieldName,
): DraftField<string | number | null> {
  switch (name) {
    case "brand":
    case "model":
    case "slug":
    case "description":
    case "imageUrl":
      return draft.identity[name];
    case "esc_type":
    case "motor_output_count":
    case "continuous_current_amps":
    case "burst_current_amps":
    case "min_battery_cells":
    case "max_battery_cells":
    case "mount_pattern_mm":
    case "firmware":
    case "power_connector_type":
    case "esc_weight_grams":
      return draft.specifications[name];
  }
}

function Field({
  field,
  value,
  draft,
  onChange,
}: Readonly<{
  field: EscFieldDefinition;
  value: string;
  draft: EscProviderProductPublicationDraft;
  onChange: (value: string) => void;
}>) {
  const sourceField = draftField(draft, field.name);
  const id = `esc-publication-${field.name}`;
  const className =
    "mt-2 min-h-10 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 outline-none focus:ring-2 focus:ring-zinc-300";

  return (
    <div className="rounded-md border border-zinc-200 bg-white p-4">
      <label htmlFor={id} className="text-sm font-semibold text-zinc-800">
        {field.label}
      </label>
      {field.inputType === "textarea" ? (
        <textarea
          id={id}
          name={field.name}
          value={value}
          rows={4}
          onChange={(event) => onChange(event.currentTarget.value)}
          className={className}
        />
      ) : (
        <div className={field.unit ? "flex items-center gap-2" : undefined}>
          <input
            id={id}
            name={field.name}
            type={field.inputType}
            min={field.min}
            step={field.step}
            value={value}
            onChange={(event) => onChange(event.currentTarget.value)}
            className={className}
          />
          {field.unit ? (
            <span className="mt-2 text-sm font-semibold text-zinc-600">
              {field.unit}
            </span>
          ) : null}
        </div>
      )}
      {field.name === "slug" ? (
        <p className="mt-2 text-xs leading-5 text-zinc-600">
          {PUBLICATION_SLUG_HELP}
        </p>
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
            aria-label="Aperçu de l'image de l'ESC"
            className="mt-3 aspect-video w-full rounded-md border border-zinc-200 bg-zinc-100 bg-contain bg-center bg-no-repeat"
            style={{ backgroundImage: `url("${value}")` }}
          />
        ) : (
          <p className="mt-3 text-sm text-zinc-600">Aucune image</p>
        )
      ) : null}
    </div>
  );
}

function ReadinessList({
  title,
  values,
}: Readonly<{ title: string; values: readonly string[] }>) {
  return (
    <div>
      <h3 className="text-sm font-bold text-zinc-800">{title}</h3>
      {values.length > 0 ? (
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-zinc-700">
          {values.map((value) => (
            <li key={value}>{ESC_FIELD_LABELS[value] ?? value}</li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-zinc-600">Aucun</p>
      )}
    </div>
  );
}

function ReadinessSection({
  draft,
}: Readonly<{ draft: EscProviderProductPublicationDraft }>) {
  const readiness = draft.readiness;

  return (
    <section className="rounded-md border border-zinc-200 bg-zinc-50 p-4">
      <h2 className="text-xl font-bold tracking-normal text-zinc-950">
        État du brouillon
      </h2>
      <p className="mt-2 text-sm font-semibold text-zinc-800">
        {readiness.status === "ready-for-publication-validation"
          ? "Prêt pour la validation de publication"
          : "Brouillon incomplet"}
      </p>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <ReadinessList
          title="Champs manquants"
          values={readiness.missingFields}
        />
        <ReadinessList
          title="Confirmations humaines requises"
          values={readiness.fieldsRequiringHumanConfirmation}
        />
        <ReadinessList
          title="Champs à faible confiance"
          values={readiness.lowConfidenceFields}
        />
        <ReadinessList
          title="Variantes à vérifier"
          values={readiness.variantSensitiveFields}
        />
      </div>
      {readiness.blockingIssues.length > 0 ? (
        <div className="mt-4">
          <h3 className="text-sm font-bold text-red-900">
            Blocages du brouillon
          </h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-red-900">
            {readiness.blockingIssues.map((issue) => (
              <li key={issue}>{issue}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

function QualityList({
  title,
  messages,
}: Readonly<{ title: string; messages: readonly string[] }>) {
  return (
    <div className="mt-4">
      <h3 className="text-sm font-bold text-zinc-800">{title}</h3>
      {messages.length > 0 ? (
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-zinc-700">
          {messages.map((message) => (
            <li key={message}>{message}</li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-zinc-600">Aucun</p>
      )}
    </div>
  );
}

function QualitySection({
  evaluation,
  acknowledgedWarnings,
  onAcknowledgementChange,
}: Readonly<{
  evaluation:
    ProviderProductComponentPublicationEvaluationResultFor<"esc">;
  acknowledgedWarnings: readonly EscPublicationQualityAcknowledgement[];
  onAcknowledgementChange: (
    acknowledgement: EscPublicationQualityAcknowledgement,
    checked: boolean,
  ) => void;
}>) {
  const quality = evaluation.quality;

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
              <li key={`${issue.code}-${issue.fields.join("-")}`}>
                {issue.message}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {quality.warnings.length > 0 ? (
        <div className="mt-4 rounded-md border border-amber-200 bg-amber-50 p-3">
          <h3 className="text-sm font-bold text-amber-950">
            Avertissements à reconnaître
          </h3>
          <ul className="mt-2 grid gap-3 text-sm text-amber-950">
            {quality.warnings.map((warning) => {
              const acknowledgement = {
                code: warning.code,
                fingerprint: warning.fingerprint,
              } satisfies EscPublicationQualityAcknowledgement;
              const checked = acknowledgedWarnings.some(
                (candidate) =>
                  candidate.code === acknowledgement.code &&
                  candidate.fingerprint === acknowledgement.fingerprint,
              );
              const id = `esc-quality-warning-${warning.code}`;

              return (
                <li key={`${warning.code}-${warning.fingerprint}`}>
                  <p className="font-semibold">{warning.message}</p>
                  <div className="mt-2">
                    <input
                      id={id}
                      type="checkbox"
                      name="qualityWarningAcknowledgement"
                      value={createEscQualityAcknowledgementValue(warning)}
                      checked={checked}
                      onChange={(event) =>
                        onAcknowledgementChange(
                          acknowledgement,
                          event.currentTarget.checked,
                        )
                      }
                      className="h-4 w-4 rounded border-zinc-400"
                    />
                    <label
                      htmlFor={id}
                      className="ml-2 align-middle font-semibold"
                    >
                      Je confirme avoir vérifié cet avertissement.
                    </label>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
      <QualityList
        title="Avertissements reconnus"
        messages={quality.acknowledgedWarnings.map((warning) => warning.message)}
      />
      <QualityList
        title="Avertissements non reconnus"
        messages={quality.unacknowledgedWarnings.map(
          (warning) => warning.message,
        )}
      />
      <QualityList
        title="Reconnaissances devenues obsolètes"
        messages={quality.staleAcknowledgements.map(
          (acknowledgement) =>
            ESC_WARNING_LABELS[acknowledgement.code],
        )}
      />
      <p className="mt-4 text-sm font-semibold text-zinc-700">
        {quality.canProceedToPublicationValidation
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

export function ProviderProductEscPublicationForm({
  action,
  initialState,
  initialEvaluation,
  marketOffer,
  structuredSourceRevision = 1,
}: Readonly<{
  action: EscPublicationAction;
  initialState: ProviderProductComponentPublicationActionState;
  initialEvaluation:
    ProviderProductComponentPublicationEvaluationResultFor<"esc">;
  marketOffer: ProviderProductMarketOfferPresentation;
  structuredSourceRevision?: number | null;
}>) {
  const initialValues = createEscPublicationFormValues(
    initialState,
    initialEvaluation.draft,
  );
  const initialPreview = successfulEscPublicationPreview(initialState);
  const [values, setValues] = useState(initialValues);
  const [lastSuccessfulPreview, setLastSuccessfulPreview] =
    useState<LastSuccessfulEscPublicationPreview | null>(
      initialPreview,
    );
  const [previewIsCurrent, setPreviewIsCurrent] = useState(
    initialPreview !== null,
  );
  const [acknowledgedWarnings, setAcknowledgedWarnings] = useState<
    readonly EscPublicationQualityAcknowledgement[]
  >(
    () =>
      parsedEscForm(initialState)?.executionArguments.input
        .acknowledgedQualityWarnings ?? [],
  );
  const actionWithPreviewMemory = useCallback(
    async (
      previousState: ProviderProductComponentPublicationActionState,
      formData: FormData,
    ) => {
      const nextState = await action(previousState, formData);
      const successfulPreview =
        successfulEscPublicationPreview(nextState);

      if (successfulPreview) {
        setLastSuccessfulPreview(successfulPreview);
        setPreviewIsCurrent(true);
        setValues(
          createEscPublicationParsedFormPrefill(
            successfulPreview.parsedForm,
          ),
        );
        setAcknowledgedWarnings(
          successfulPreview.parsedForm.executionArguments.input
            .acknowledgedQualityWarnings ?? [],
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
  const displayedPreview = resolveEscPublicationDisplayedPreview({
    state,
    lastSuccessfulPreview,
    initialEvaluation,
  });
  const hasValidatedPreview = hasValidatedEscPublicationPreview({
    state,
    lastSuccessfulPreview,
    previewIsCurrent,
  });
  const evaluation = displayedPreview.evaluation;

  if (state.kind === "published") {
    return <ProviderProductComponentPublicationFeedback state={state} />;
  }

  const updateValue = (name: EscFieldName, value: string) => {
    setPreviewIsCurrent(false);
    setValues((current) => ({ ...current, [name]: value }));
  };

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
        evaluation={evaluation}
        acknowledgedWarnings={acknowledgedWarnings}
        onAcknowledgementChange={(acknowledgement, checked) => {
          setPreviewIsCurrent(false);
          setAcknowledgedWarnings((current) =>
            checked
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
      />

      <section className="rounded-md border border-zinc-200 bg-zinc-50 p-4">
        <h2 className="text-xl font-bold tracking-normal text-zinc-950">
          Identité publique
        </h2>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {IDENTITY_FIELDS.map((field) => (
            <Field
              key={field.name}
              field={field}
              value={values[field.name]}
              draft={evaluation.draft}
              onChange={(value) => updateValue(field.name, value)}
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
          Vérifiez la preview et reconnaissez les avertissements avant de
          publier l’ESC.
        </p>
        <div className="mt-4 rounded-md border border-amber-200 bg-amber-50 p-3">
          <input
            id="confirm-esc-publication"
            name="confirmPublication"
            type="checkbox"
            value="on"
            className="h-4 w-4 rounded border-zinc-400"
          />
          <label
            htmlFor="confirm-esc-publication"
            className="ml-2 align-middle text-sm font-semibold text-amber-950"
          >
            Je confirme la création et la publication de cet ESC dans le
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
          label="Publier l'ESC"
          pendingLabel="Publication en cours"
          disabled={
            structuredSourceRevision === null ||
            !hasValidatedPreview ||
            !evaluation.quality.canProceedToPublicationValidation
          }
          primary
        />
      </div>
    </form>
  );
}
