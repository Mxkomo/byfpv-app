"use client";

import { useActionState, useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import {
  ProviderProductMarketOfferCard,
  type ProviderProductMarketOfferPresentation,
} from "../../../../features/provider-product-market-offer-presentation/provider-product-market-offer-card";
import type {
  MotorPublicationQualityAcknowledgement,
  MotorPublicationQualityWarning,
} from "../../../../server/motor-publication-quality/motor-publication-quality-types";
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
  DraftField,
} from "../../../../server/provider-publication-readiness";
import type {
  MotorProviderProductPublicationDraft,
} from "../../../../server/provider-publication-readiness/motor-publication-draft";
import { ProviderProductComponentPublicationFeedback } from "./provider-product-component-publication-feedback";
import { ProviderProductPublicationTechnicalSummary } from "./provider-product-publication-technical-summary";
import {
  createMotorPublicationDraftPrefill,
  createMotorPublicationParsedFormPrefill,
  draftFieldPrefillLabel,
  type MotorPublicationPrefillValues,
  PUBLICATION_SLUG_HELP,
  resolveProviderProductPublicationFormPrefill,
} from "./provider-product-component-publication-prefill";

type MotorPublicationAction = (
  state: ProviderProductComponentPublicationActionState,
  formData: FormData,
) => Promise<ProviderProductComponentPublicationActionState>;

type MotorIdentityFieldName =
  | "brand"
  | "model"
  | "slug"
  | "description"
  | "imageUrl";

export function motorIdentityFieldInvalidatesConfirmation(
  fieldName: MotorIdentityFieldName,
) {
  switch (fieldName) {
    case "brand":
    case "model":
    case "slug":
    case "description":
    case "imageUrl":
      return true;
  }
}

type MotorFormTechnicalReference = Readonly<{
  structuredSourceRevision: number | null;
  variantResolutionKey: string;
}>;

export function isMotorTechnicalReferenceConfirmed({
  confirmed,
  active,
}: Readonly<{
  confirmed: MotorFormTechnicalReference | null;
  active: MotorFormTechnicalReference;
}>) {
  return (
    confirmed?.structuredSourceRevision === active.structuredSourceRevision &&
    confirmed?.variantResolutionKey === active.variantResolutionKey
  );
}

type MotorSpecificationFieldName =
  | "stator_width_mm"
  | "stator_height_mm"
  | "kv"
  | "mount_pattern_mm"
  | "propeller_mount_type"
  | "shaft_diameter_mm"
  | "motor_weight_grams"
  | "min_battery_cells"
  | "max_battery_cells";

type MotorFieldName =
  | MotorIdentityFieldName
  | MotorSpecificationFieldName;

export type LastSuccessfulMotorPublicationPreview = Readonly<{
  evaluation:
    ProviderProductComponentPublicationEvaluationResultFor<"motor">;
  parsedForm:
    ParsedProviderProductComponentPublicationFormFor<"motor">;
  technicalReference:
    ProviderProductComponentPublicationEvaluationResultFor<"motor">["technicalReference"];
  humanConfirmations: Readonly<{
    identity: boolean;
    specifications: boolean;
  }>;
}>;

type MotorPublicationConfirmationState = Readonly<{
  confirmIdentity: boolean;
  confirmedTechnicalReference: MotorFormTechnicalReference | null;
}>;

export function motorPublicationConfirmationStateFromPreview(
  preview: LastSuccessfulMotorPublicationPreview | null,
): MotorPublicationConfirmationState {
  return {
    confirmIdentity: preview?.humanConfirmations.identity ?? false,
    confirmedTechnicalReference:
      preview?.humanConfirmations.specifications === true
        ? preview.technicalReference
        : null,
  };
}

const EMPTY_VALUES: MotorPublicationPrefillValues = {
  brand: "",
  model: "",
  slug: "",
  description: "",
  imageUrl: "",
  stator_width_mm: "",
  stator_height_mm: "",
  kv: "",
  mount_pattern_mm: "",
  propeller_mount_type: "",
  shaft_diameter_mm: "",
  motor_weight_grams: "",
  min_battery_cells: "",
  max_battery_cells: "",
};

const IDENTITY_FIELDS = [
  { name: "brand", label: "Marque", inputType: "text" },
  { name: "model", label: "Modèle", inputType: "text" },
  { name: "slug", label: "Slug public", inputType: "text" },
  { name: "description", label: "Description", inputType: "textarea" },
  { name: "imageUrl", label: "Image publique", inputType: "url" },
] as const satisfies readonly {
  name: MotorIdentityFieldName;
  label: string;
  inputType: "text" | "textarea" | "url";
}[];

const SPECIFICATION_FIELDS = [
  { name: "stator_width_mm", label: "Largeur stator (mm)", inputType: "number" },
  { name: "stator_height_mm", label: "Hauteur stator (mm)", inputType: "number" },
  { name: "kv", label: "KV", inputType: "number" },
  { name: "mount_pattern_mm", label: "Entraxe montage moteur (mm)", inputType: "text" },
  { name: "propeller_mount_type", label: "Type de montage hélice", inputType: "text" },
  { name: "shaft_diameter_mm", label: "Diamètre axe (mm)", inputType: "number" },
  { name: "motor_weight_grams", label: "Poids moteur (g)", inputType: "number" },
  { name: "min_battery_cells", label: "Batterie min (S)", inputType: "number" },
  { name: "max_battery_cells", label: "Batterie max (S)", inputType: "number" },
] as const satisfies readonly {
  name: MotorSpecificationFieldName;
  label: string;
  inputType: "text" | "number";
}[];

const MOTOR_FIELD_LABELS: Readonly<Record<string, string>> = {
  "identity.brand": "Marque",
  "identity.model": "Modèle",
  "identity.slug": "Slug public",
  "identity.description": "Description",
  "identity.imageUrl": "Image publique",
  "specifications.stator_width_mm": "Largeur stator",
  "specifications.stator_height_mm": "Hauteur stator",
  "specifications.kv": "KV",
  "specifications.mount_pattern_mm": "Entraxe montage moteur",
  "specifications.propeller_mount_type": "Type de montage hélice",
  "specifications.shaft_diameter_mm": "Diamètre axe",
  "specifications.motor_weight_grams": "Poids moteur",
  "specifications.min_battery_cells": "Batterie minimum",
  "specifications.max_battery_cells": "Batterie maximum",
};

const MOTOR_WARNING_LABELS = {
  "missing-motor-title-signal":
    "Le titre ne contient pas de signal moteur clair.",
  "classification-unknown":
    "La classification du produit reste incertaine.",
  "suspicious-uniform-numeric-values":
    "Plusieurs valeurs numériques doivent être vérifiées.",
  "confirmed-value-differs-from-extraction":
    "Une valeur confirmée diffère de l'extraction courante.",
} as const;

function parsedMotorForm(
  state: ProviderProductComponentPublicationActionState,
): ParsedProviderProductComponentPublicationFormFor<"motor"> | null {
  return state.kind === "validated-preview" && state.category === "motor"
    ? state.parsedForm
    : null;
}

function successfulMotorPublicationPreview(
  state: ProviderProductComponentPublicationActionState,
): LastSuccessfulMotorPublicationPreview | null {
  const parsedForm = parsedMotorForm(state);

  return parsedForm &&
    state.kind === "validated-preview" &&
    state.category === "motor"
    ? {
        evaluation: state.evaluation,
        parsedForm,
        technicalReference: state.technicalReference,
        humanConfirmations: state.humanConfirmations,
      }
    : null;
}

export function motorPublicationActionInvalidatesTechnicalConfirmation(
  state: ProviderProductComponentPublicationActionState,
) {
  return (
    state.kind === "error" &&
    state.message.includes("La source structurée ou la variante a changé")
  );
}

export function resolveMotorPublicationDisplayedPreview({
  state,
  lastSuccessfulPreview,
  initialEvaluation,
}: Readonly<{
  state: ProviderProductComponentPublicationActionState;
  lastSuccessfulPreview:
    LastSuccessfulMotorPublicationPreview | null;
  initialEvaluation:
    ProviderProductComponentPublicationEvaluationResultFor<"motor">;
}>): Readonly<{
  evaluation:
    ProviderProductComponentPublicationEvaluationResultFor<"motor">;
  parsedForm:
    ParsedProviderProductComponentPublicationFormFor<"motor"> | null;
  technicalReference:
    ProviderProductComponentPublicationEvaluationResultFor<"motor">["technicalReference"] | null;
  humanConfirmations: Readonly<{
    identity: boolean;
    specifications: boolean;
  }>;
}> {
  const currentPreview = successfulMotorPublicationPreview(state);

  return (
    currentPreview ??
    lastSuccessfulPreview ?? {
      evaluation: initialEvaluation,
      parsedForm: null,
      technicalReference: null,
      humanConfirmations: { identity: false, specifications: false },
    }
  );
}

export function hasValidatedMotorPublicationPreview({
  state,
  lastSuccessfulPreview,
}: Readonly<{
  state: ProviderProductComponentPublicationActionState;
  lastSuccessfulPreview:
    LastSuccessfulMotorPublicationPreview | null;
}>) {
  return (
    successfulMotorPublicationPreview(state) !== null ||
    lastSuccessfulPreview !== null
  );
}

export function createMotorPublicationFormValues(
  state: ProviderProductComponentPublicationActionState,
  initialDraft?: MotorProviderProductPublicationDraft,
  lastSuccessfulPreview:
    LastSuccessfulMotorPublicationPreview | null = null,
) {
  const parsedForm = parsedMotorForm(state);

  return resolveProviderProductPublicationFormPrefill({
    currentPreview: parsedForm
      ? createMotorPublicationParsedFormPrefill(parsedForm)
      : null,
    lastSuccessfulPreview: lastSuccessfulPreview
      ? createMotorPublicationParsedFormPrefill(
          lastSuccessfulPreview.parsedForm,
        )
      : null,
    scanPrefill: initialDraft
      ? createMotorPublicationDraftPrefill(initialDraft)
      : EMPTY_VALUES,
  });
}

export function createMotorQualityAcknowledgementValue(
  warning: MotorPublicationQualityWarning,
) {
  return JSON.stringify({
    code: warning.code,
    fingerprint: warning.fingerprint,
  } satisfies MotorPublicationQualityAcknowledgement);
}

function Field({
  name,
  label,
  inputType,
  value,
  draftField,
  onChange,
}: Readonly<{
  name: MotorFieldName;
  label: string;
  inputType: "text" | "number" | "textarea" | "url";
  value: string;
  draftField: DraftField<string | number | null>;
  onChange: (value: string) => void;
}>) {
  const id = `motor-publication-${name}`;
  const className =
    "mt-2 min-h-10 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 outline-none focus:ring-2 focus:ring-zinc-300";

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
          rows={4}
          onChange={(event) => onChange(event.currentTarget.value)}
          className={className}
        />
      ) : (
        <input
          id={id}
          name={name}
          type={inputType}
          step={inputType === "number" ? "any" : undefined}
          value={value}
          onChange={(event) => onChange(event.currentTarget.value)}
          className={className}
        />
      )}
      {name === "slug" ? (
        <p className="mt-2 text-xs leading-5 text-zinc-600">
          {PUBLICATION_SLUG_HELP}
        </p>
      ) : null}
      <p className="mt-2 text-xs font-semibold text-zinc-600">
        {draftFieldPrefillLabel(draftField)}
      </p>
      {draftField.status === "suggested" ? (
        <p className="mt-1 text-xs text-zinc-600">
          Suggestion : {String(draftField.value ?? "")}
        </p>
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
            <li key={value}>{MOTOR_FIELD_LABELS[value] ?? value}</li>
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
}: Readonly<{ draft: MotorProviderProductPublicationDraft }>) {
  return (
    <section className="rounded-md border border-zinc-200 bg-zinc-50 p-4">
      <h2 className="text-xl font-bold tracking-normal text-zinc-950">
        État du brouillon
      </h2>
      <p className="mt-2 text-sm font-semibold text-zinc-800">
        {draft.readiness.status === "ready-for-publication-validation"
          ? "Prêt pour la validation de publication"
          : "Brouillon incomplet"}
      </p>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <ReadinessList
          title="Champs manquants"
          values={draft.readiness.missingFields}
        />
        <ReadinessList
          title="Confirmations humaines requises"
          values={draft.readiness.fieldsRequiringHumanConfirmation}
        />
      </div>
      {draft.readiness.blockingIssues.length > 0 ? (
        <ul className="mt-4 list-disc space-y-1 pl-5 text-sm text-red-900">
          {draft.readiness.blockingIssues.map((issue) => (
            <li key={issue}>{issue}</li>
          ))}
        </ul>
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
    ProviderProductComponentPublicationEvaluationResultFor<"motor">;
  acknowledgedWarnings: readonly MotorPublicationQualityAcknowledgement[];
  onAcknowledgementChange: (
    acknowledgement: MotorPublicationQualityAcknowledgement,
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
              } satisfies MotorPublicationQualityAcknowledgement;
              const checked = acknowledgedWarnings.some(
                (candidate) =>
                  candidate.code === acknowledgement.code &&
                  candidate.fingerprint === acknowledgement.fingerprint,
              );
              const id = `motor-quality-warning-${warning.code}`;

              return (
                <li key={`${warning.code}-${warning.fingerprint}`}>
                  <p className="font-semibold">{warning.message}</p>
                  <div className="mt-2">
                    <input
                      id={id}
                      type="checkbox"
                      name="qualityWarningAcknowledgement"
                      value={createMotorQualityAcknowledgementValue(warning)}
                      checked={checked}
                      onChange={(event) =>
                        onAcknowledgementChange(
                          acknowledgement,
                          event.currentTarget.checked,
                        )
                      }
                      className="h-4 w-4 rounded border-zinc-400 outline-none focus-visible:ring-2 focus-visible:ring-[var(--byfpv-accent)] focus-visible:ring-offset-2"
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
        messages={quality.unacknowledgedWarnings.map((warning) => warning.message)}
      />
      <QualityList
        title="Reconnaissances devenues obsolètes"
        messages={quality.staleAcknowledgements.map(
          (acknowledgement) => MOTOR_WARNING_LABELS[acknowledgement.code],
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

export function ProviderProductMotorPublicationForm({
  action,
  initialState,
  initialEvaluation,
  marketOffer,
  structuredSourceRevision = 1,
  variantResolutionKey = "variant-resolution:unavailable",
}: Readonly<{
  action: MotorPublicationAction;
  initialState: ProviderProductComponentPublicationActionState;
  initialEvaluation:
    ProviderProductComponentPublicationEvaluationResultFor<"motor">;
  marketOffer: ProviderProductMarketOfferPresentation;
  structuredSourceRevision?: number | null;
  variantResolutionKey?: string;
}>) {
  const initialValues = createMotorPublicationFormValues(
    initialState,
    initialEvaluation.draft,
  );
  const initialSuccessfulPreview = successfulMotorPublicationPreview(initialState);
  const initialConfirmationState =
    motorPublicationConfirmationStateFromPreview(initialSuccessfulPreview);
  const [values, setValues] = useState(initialValues);
  const [lastSuccessfulPreview, setLastSuccessfulPreview] =
    useState<LastSuccessfulMotorPublicationPreview | null>(() =>
      initialSuccessfulPreview,
    );
  const [acknowledgedWarnings, setAcknowledgedWarnings] = useState<
    readonly MotorPublicationQualityAcknowledgement[]
  >(
    () =>
      parsedMotorForm(initialState)?.executionArguments.input
        .acknowledgedQualityWarnings ?? [],
  );
  const [confirmIdentity, setConfirmIdentity] = useState(
    initialConfirmationState.confirmIdentity,
  );
  const [confirmedTechnicalReference, setConfirmedTechnicalReference] =
    useState<MotorFormTechnicalReference | null>(
      initialConfirmationState.confirmedTechnicalReference,
    );
  const [confirmPublication, setConfirmPublication] = useState(false);
  const [state, formAction] = useActionState(action, initialState);
  /* eslint-disable react-hooks/set-state-in-effect -- React 19 resets the submitted form after the action resolves; the validated server state must be reapplied after that reset. */
  useEffect(() => {
    const successfulPreview = successfulMotorPublicationPreview(state);

    if (successfulPreview) {
      const confirmationState =
        motorPublicationConfirmationStateFromPreview(successfulPreview);
      setLastSuccessfulPreview(successfulPreview);
      setValues(
        createMotorPublicationParsedFormPrefill(
          successfulPreview.parsedForm,
        ),
      );
      setConfirmIdentity(confirmationState.confirmIdentity);
      setConfirmedTechnicalReference(
        confirmationState.confirmedTechnicalReference,
      );
      setConfirmPublication(false);
      setAcknowledgedWarnings(
        successfulPreview.parsedForm.executionArguments.input
          .acknowledgedQualityWarnings ?? [],
      );
    } else if (motorPublicationActionInvalidatesTechnicalConfirmation(state)) {
      setConfirmedTechnicalReference(null);
    }
  }, [state]);
  /* eslint-enable react-hooks/set-state-in-effect */
  const displayedPreview = resolveMotorPublicationDisplayedPreview({
    state,
    lastSuccessfulPreview,
    initialEvaluation,
  });
  const hasValidatedPreview = hasValidatedMotorPublicationPreview({
    state,
    lastSuccessfulPreview,
  });
  const evaluation = displayedPreview.evaluation;
  const latestPreviewTechnicalReference = displayedPreview.parsedForm
    ? displayedPreview.technicalReference
    : null;
  const activeStructuredSourceRevision =
    latestPreviewTechnicalReference?.structuredSourceRevision ??
    structuredSourceRevision;
  const activeVariantResolutionKey =
    latestPreviewTechnicalReference?.variantResolutionKey ??
    variantResolutionKey;
  const confirmSpecifications = isMotorTechnicalReferenceConfirmed({
    confirmed: confirmedTechnicalReference,
    active: {
      structuredSourceRevision: activeStructuredSourceRevision,
      variantResolutionKey: activeVariantResolutionKey,
    },
  });

  if (state.kind === "published") {
    return <ProviderProductComponentPublicationFeedback state={state} />;
  }

  return (
    <form
      action={formAction}
      autoComplete="off"
      className="flex flex-col gap-6"
    >
      {activeStructuredSourceRevision !== null ? (
        <input
          type="hidden"
          name="structuredSourceRevision"
          value={activeStructuredSourceRevision}
        />
      ) : null}
      <input
        type="hidden"
        name="variantResolutionKey"
        value={activeVariantResolutionKey}
      />
      <ProviderProductComponentPublicationFeedback state={state} />
      <ProviderProductMarketOfferCard offer={marketOffer} />
      <ReadinessSection draft={evaluation.draft} />
      <QualitySection
        evaluation={evaluation}
        acknowledgedWarnings={acknowledgedWarnings}
        onAcknowledgementChange={(acknowledgement, checked) =>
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
          )
        }
      />

      <section className="rounded-md border border-zinc-200 bg-zinc-50 p-4">
        <h2 className="text-xl font-bold tracking-normal text-zinc-950">
          Identité publique
        </h2>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {IDENTITY_FIELDS.map((field) => (
            <Field
              key={field.name}
              {...field}
              value={values[field.name]}
              draftField={evaluation.draft.identity[field.name]}
              onChange={(value) =>
                {
                  if (motorIdentityFieldInvalidatesConfirmation(field.name)) {
                    setConfirmIdentity(false);
                  }
                  setValues((current) => ({
                    ...current,
                    [field.name]: value,
                  }));
                }
              }
            />
          ))}
        </div>
      </section>

      <ProviderProductPublicationTechnicalSummary
        fields={SPECIFICATION_FIELDS}
        values={values as unknown as Readonly<Record<string, unknown>>}
        structuredSourceRevision={activeStructuredSourceRevision}
      />

      <section className="rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] p-4 text-[var(--byfpv-text)]">
        <h2 className="text-xl font-bold tracking-normal">
          Confirmations humaines
        </h2>
        <div className="mt-4 grid gap-3">
          <div>
            <input
              id="confirm-motor-identity"
              name="confirmIdentity"
              type="checkbox"
              value="on"
              checked={confirmIdentity}
              onChange={(event) => setConfirmIdentity(event.currentTarget.checked)}
              className="h-4 w-4 rounded border-zinc-400 outline-none focus-visible:ring-2 focus-visible:ring-[var(--byfpv-accent)] focus-visible:ring-offset-2"
            />
            <label htmlFor="confirm-motor-identity" className="ml-2 align-middle text-sm font-semibold">
              Je confirme l’identité publique affichée.
            </label>
            {!confirmIdentity ? (
              <p className="mt-1 text-sm text-[var(--byfpv-muted)]">
                L’identité affichée reste proposée et requiert votre confirmation explicite.
              </p>
            ) : null}
          </div>
          <div>
            <input
              id="confirm-motor-specifications"
              name="confirmSpecifications"
              type="checkbox"
              value="on"
              checked={confirmSpecifications}
              onChange={(event) =>
                setConfirmedTechnicalReference(
                  event.currentTarget.checked
                    ? {
                        structuredSourceRevision:
                          activeStructuredSourceRevision,
                        variantResolutionKey: activeVariantResolutionKey,
                      }
                    : null,
                )
              }
              className="h-4 w-4 rounded border-zinc-400 outline-none focus-visible:ring-2 focus-visible:ring-[var(--byfpv-accent)] focus-visible:ring-offset-2"
            />
            <label htmlFor="confirm-motor-specifications" className="ml-2 align-middle text-sm font-semibold">
              Je confirme que les spécifications techniques correspondent à la variante sélectionnée et à la source structurée courante.
            </label>
            {!confirmSpecifications ? (
              <p className="mt-1 text-sm text-[var(--byfpv-muted)]">
                Les spécifications restent non confirmées tant que cette décision n’est pas cochée.
              </p>
            ) : null}
          </div>
        </div>
      </section>

      <section className="rounded-md border border-zinc-200 bg-white p-4">
        <h2 className="text-xl font-bold tracking-normal text-zinc-950">
          Publication
        </h2>
        <p className="mt-2 text-sm font-semibold text-zinc-700">
          Vérifiez la preview et reconnaissez les avertissements avant de
          publier le moteur.
        </p>
        <div className="mt-4 rounded-md border border-amber-200 bg-amber-50 p-3">
          <input
            id="confirm-motor-publication"
            name="confirmPublication"
            type="checkbox"
            value="on"
            checked={confirmPublication}
            onChange={(event) =>
              setConfirmPublication(event.currentTarget.checked)
            }
            className="h-4 w-4 rounded border-zinc-400 outline-none focus-visible:ring-2 focus-visible:ring-[var(--byfpv-accent)] focus-visible:ring-offset-2"
          />
          <label
            htmlFor="confirm-motor-publication"
            className="ml-2 align-middle text-sm font-semibold text-amber-950"
          >
            Je confirme la création et la publication de ce moteur dans le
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
          label="Publier le moteur"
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
