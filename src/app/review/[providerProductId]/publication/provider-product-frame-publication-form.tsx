"use client";

import { useActionState, useCallback, useState } from "react";
import { useFormStatus } from "react-dom";
import {
  ProviderProductMarketOfferCard,
  type ProviderProductMarketOfferPresentation,
} from "../../../../features/provider-product-market-offer-presentation/provider-product-market-offer-card";
import type {
  FramePublicationQualityAcknowledgement,
  FramePublicationQualityWarning,
} from "@/server/frame-publication-quality";
import type {
  ProviderProductComponentPublicationActionState,
} from "@/server/provider-product-component-publication-action";
import type {
  ProviderProductComponentPublicationEvaluationResultFor,
} from "@/server/provider-product-component-publication-evaluation";
import type {
  ParsedProviderProductComponentPublicationFormFor,
} from "@/server/provider-product-component-publication-form";
import type {
  DraftField,
  FrameProviderProductPublicationDraft,
} from "@/server/provider-publication-readiness";
import { ProviderProductComponentPublicationFeedback } from "./provider-product-component-publication-feedback";
import {
  createFramePublicationDraftPrefill,
  createFramePublicationParsedFormPrefill,
  draftFieldPrefillLabel,
  type FramePublicationPrefillValues,
  PUBLICATION_SLUG_HELP,
  resolveProviderProductPublicationFormPrefill,
} from "./provider-product-component-publication-prefill";

type FramePublicationAction = (
  state: ProviderProductComponentPublicationActionState,
  formData: FormData,
) => Promise<ProviderProductComponentPublicationActionState>;

type FrameScalarFieldName =
  | "brand"
  | "model"
  | "slug"
  | "description"
  | "imageUrl"
  | "wheelbase_mm"
  | "max_prop_size_inches"
  | "frame_weight_grams"
  | "frame_format";

export type FrameRepeatedFieldName =
  | "motor_mount_patterns_mm"
  | "stack_mount_patterns_mm"
  | "camera_widths_mm";

type FrameFormValues = FramePublicationPrefillValues["scalar"];
type FrameRepeatedValues = FramePublicationPrefillValues["repeated"];

export type LastSuccessfulFramePublicationPreview = Readonly<{
  evaluation:
    ProviderProductComponentPublicationEvaluationResultFor<"frame">;
  parsedForm:
    ParsedProviderProductComponentPublicationFormFor<"frame">;
}>;

const EMPTY_SCALAR_VALUES: FrameFormValues = {
  brand: "",
  model: "",
  slug: "",
  description: "",
  imageUrl: "",
  wheelbase_mm: "",
  max_prop_size_inches: "",
  frame_weight_grams: "",
  frame_format: "",
};

const COMMON_FIELDS = [
  { name: "brand", label: "Marque", inputType: "text" },
  { name: "model", label: "Modèle", inputType: "text" },
  { name: "slug", label: "Slug public", inputType: "text" },
  { name: "description", label: "Description", inputType: "textarea" },
  { name: "imageUrl", label: "URL de l'image", inputType: "url" },
] as const satisfies readonly {
  name: FrameScalarFieldName;
  label: string;
  inputType: "text" | "textarea" | "url";
}[];

const SPECIFICATION_FIELDS = [
  { name: "wheelbase_mm", label: "Empattement (mm)", inputType: "number" },
  {
    name: "max_prop_size_inches",
    label: "Taille maximale d'hélice (pouces)",
    inputType: "number",
  },
  {
    name: "frame_weight_grams",
    label: "Poids de la frame (g)",
    inputType: "number",
  },
  { name: "frame_format", label: "Format de frame", inputType: "text" },
] as const satisfies readonly {
  name: FrameScalarFieldName;
  label: string;
  inputType: "text" | "number";
}[];

const REPEATED_FIELDS = [
  {
    name: "motor_mount_patterns_mm",
    label: "Pattern de montage moteur (mm)",
    inputType: "text",
  },
  {
    name: "stack_mount_patterns_mm",
    label: "Pattern de montage stack (mm)",
    inputType: "text",
  },
  {
    name: "camera_widths_mm",
    label: "Largeur caméra (mm)",
    inputType: "number",
  },
] as const satisfies readonly {
  name: FrameRepeatedFieldName;
  label: string;
  inputType: "text" | "number";
}[];

const FRAME_FIELD_LABELS = {
  brand: "Marque",
  model: "Modèle",
  slug: "Slug public",
  description: "Description",
  imageUrl: "URL de l'image",
  wheelbase_mm: "Empattement",
  max_prop_size_inches: "Taille maximale d'hélice",
  motor_mount_patterns_mm: "Patterns de montage moteur",
  stack_mount_patterns_mm: "Patterns de montage stack",
  camera_widths_mm: "Largeurs caméra",
  frame_weight_grams: "Poids de la frame",
  frame_format: "Format de frame",
} as const;

const FRAME_WARNING_LABELS = {
  "missing-frame-title-signal": "Le titre ne contient pas de signal frame clair.",
  "classification-unknown": "La classification du produit reste incertaine.",
  "confirmed-value-differs-from-extraction":
    "Une valeur confirmée diffère de l'extraction courante.",
} as const;

function parsedFrameForm(
  state: ProviderProductComponentPublicationActionState,
): ParsedProviderProductComponentPublicationFormFor<"frame"> | null {
  return state.kind === "validated-preview" && state.category === "frame"
    ? state.parsedForm
    : null;
}

function successfulFramePublicationPreview(
  state: ProviderProductComponentPublicationActionState,
): LastSuccessfulFramePublicationPreview | null {
  const parsedForm = parsedFrameForm(state);

  return parsedForm &&
    state.kind === "validated-preview" &&
    state.category === "frame"
    ? {
        evaluation: state.evaluation,
        parsedForm,
      }
    : null;
}

export function resolveFramePublicationDisplayedPreview({
  state,
  lastSuccessfulPreview,
  initialEvaluation,
}: Readonly<{
  state: ProviderProductComponentPublicationActionState;
  lastSuccessfulPreview:
    LastSuccessfulFramePublicationPreview | null;
  initialEvaluation:
    ProviderProductComponentPublicationEvaluationResultFor<"frame">;
}>): Readonly<{
  evaluation:
    ProviderProductComponentPublicationEvaluationResultFor<"frame">;
  parsedForm:
    ParsedProviderProductComponentPublicationFormFor<"frame"> | null;
}> {
  const currentParsedForm = parsedFrameForm(state);

  if (
    currentParsedForm &&
    state.kind === "validated-preview" &&
    state.category === "frame"
  ) {
    return {
      evaluation: state.evaluation,
      parsedForm: currentParsedForm,
    };
  }

  if (lastSuccessfulPreview) {
    return lastSuccessfulPreview;
  }

  return {
    evaluation: initialEvaluation,
    parsedForm: null,
  };
}

export function hasValidatedFramePublicationPreview({
  state,
  lastSuccessfulPreview,
}: Readonly<{
  state: ProviderProductComponentPublicationActionState;
  lastSuccessfulPreview:
    LastSuccessfulFramePublicationPreview | null;
}>) {
  return (
    successfulFramePublicationPreview(state) !== null ||
    lastSuccessfulPreview !== null
  );
}

export function createFramePublicationFormValues(
  state: ProviderProductComponentPublicationActionState,
  initialDraft?: FrameProviderProductPublicationDraft,
  lastSuccessfulPreview:
    LastSuccessfulFramePublicationPreview | null = null,
): Readonly<{
  scalar: FrameFormValues;
  repeated: FrameRepeatedValues;
}> {
  const parsedForm = parsedFrameForm(state);
  const emptyValues = {
    scalar: EMPTY_SCALAR_VALUES,
    repeated: {
      motor_mount_patterns_mm: [""],
      stack_mount_patterns_mm: [""],
      camera_widths_mm: [""],
    },
  } satisfies FramePublicationPrefillValues;

  return resolveProviderProductPublicationFormPrefill({
    currentPreview: parsedForm
      ? createFramePublicationParsedFormPrefill(parsedForm)
      : null,
    lastSuccessfulPreview: lastSuccessfulPreview
      ? createFramePublicationParsedFormPrefill(
          lastSuccessfulPreview.parsedForm,
        )
      : null,
    scanPrefill: initialDraft
      ? createFramePublicationDraftPrefill(initialDraft)
      : emptyValues,
  });
}

export function appendFramePublicationRepeatedValue(
  values: FrameRepeatedValues,
  field: FrameRepeatedFieldName,
): FrameRepeatedValues {
  return { ...values, [field]: [...values[field], ""] };
}

export function removeFramePublicationRepeatedValue(
  values: FrameRepeatedValues,
  field: FrameRepeatedFieldName,
  index: number,
): FrameRepeatedValues {
  if (values[field].length <= 1) {
    return values;
  }

  return {
    ...values,
    [field]: values[field].filter((_, valueIndex) => valueIndex !== index),
  };
}

export function updateFramePublicationRepeatedValue(
  values: FrameRepeatedValues,
  field: FrameRepeatedFieldName,
  index: number,
  value: string,
): FrameRepeatedValues {
  return {
    ...values,
    [field]: values[field].map((current, valueIndex) =>
      valueIndex === index ? value : current,
    ),
  };
}

export function createFrameQualityAcknowledgementValue(
  warning: FramePublicationQualityWarning,
) {
  return JSON.stringify({
    code: warning.code,
    fingerprint: warning.fingerprint,
  } satisfies FramePublicationQualityAcknowledgement);
}

function fieldLabel(path: string) {
  const name = path.replace(/^identity\.|^specifications\./, "");

  return name in FRAME_FIELD_LABELS
    ? FRAME_FIELD_LABELS[name as keyof typeof FRAME_FIELD_LABELS]
    : path;
}

function suggestionText<T>(field: DraftField<T>) {
  if (field.status === "missing") {
    return null;
  }

  if (Array.isArray(field.value)) {
    return field.value.join(", ");
  }

  return field.value === null ? "Valeur vide" : String(field.value);
}

function fieldStatus(field: DraftField<unknown>) {
  return draftFieldPrefillLabel(field);
}

function DraftSuggestion({ field }: { field: DraftField<unknown> }) {
  const suggestion = suggestionText(field);

  return (
    <div className="mt-2 text-xs font-semibold text-zinc-600">
      <p>{fieldStatus(field)}</p>
      {suggestion !== null ? (
        <p className="mt-1 break-words">Suggestion : {suggestion}</p>
      ) : null}
    </div>
  );
}

function ScalarField({
  field,
  draftField,
  value,
  onChange,
}: {
  field: (typeof COMMON_FIELDS)[number] | (typeof SPECIFICATION_FIELDS)[number];
  draftField: DraftField<unknown>;
  value: string;
  onChange(value: string): void;
}) {
  const id = `frame-publication-${field.name}`;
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
        <input
          id={id}
          name={field.name}
          type={field.inputType}
          step={field.inputType === "number" ? "any" : undefined}
          value={value}
          onChange={(event) => onChange(event.currentTarget.value)}
          className={className}
        />
      )}
      {field.name === "slug" ? (
        <p className="mt-2 text-xs leading-5 text-zinc-600">
          {PUBLICATION_SLUG_HELP}
        </p>
      ) : null}
      <DraftSuggestion field={draftField} />
    </div>
  );
}

function RepeatedField({
  field,
  values,
  draftField,
  onAdd,
  onRemove,
  onChange,
}: {
  field: (typeof REPEATED_FIELDS)[number];
  values: readonly string[];
  draftField: DraftField<unknown>;
  onAdd(): void;
  onRemove(index: number): void;
  onChange(index: number, value: string): void;
}) {
  return (
    <fieldset className="rounded-md border border-zinc-200 bg-white p-4">
      <legend className="px-1 text-sm font-semibold text-zinc-800">
        {field.label}
      </legend>
      <div className="mt-2 grid gap-2">
        {values.map((value, index) => {
          const id = `frame-publication-${field.name}-${index}`;

          return (
            <div key={id} className="flex flex-col gap-2 sm:flex-row">
              <div className="min-w-0 flex-1">
                <label htmlFor={id} className="sr-only">
                  {field.label}, valeur {index + 1}
                </label>
                <input
                  id={id}
                  name={field.name}
                  type={field.inputType}
                  step={field.inputType === "number" ? "any" : undefined}
                  value={value}
                  onChange={(event) =>
                    onChange(index, event.currentTarget.value)
                  }
                  className="min-h-10 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 outline-none focus:ring-2 focus:ring-zinc-300"
                />
              </div>
              {values.length > 1 ? (
                <button
                  type="button"
                  onClick={() => onRemove(index)}
                  className="min-h-10 rounded-md border border-zinc-300 px-3 py-2 text-sm font-semibold text-zinc-700 outline-none hover:border-zinc-950 hover:text-zinc-950 focus:ring-2 focus:ring-zinc-300"
                >
                  Supprimer la valeur {index + 1}
                </button>
              ) : null}
            </div>
          );
        })}
      </div>
      <button
        type="button"
        onClick={onAdd}
        className="mt-3 min-h-10 rounded-md border border-zinc-950 px-3 py-2 text-sm font-semibold text-zinc-950 outline-none hover:bg-zinc-950 hover:text-white focus:ring-2 focus:ring-zinc-300"
      >
        Ajouter une valeur
      </button>
      <DraftSuggestion field={draftField} />
    </fieldset>
  );
}

function ReadinessSection({
  draft,
}: {
  draft: FrameProviderProductPublicationDraft;
}) {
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

function ReadinessList({
  title,
  values,
}: {
  title: string;
  values: readonly string[];
}) {
  return (
    <div>
      <h3 className="text-sm font-bold text-zinc-800">{title}</h3>
      {values.length > 0 ? (
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-zinc-700">
          {values.map((value) => (
            <li key={value}>{fieldLabel(value)}</li>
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
}: {
  evaluation:
    ProviderProductComponentPublicationEvaluationResultFor<"frame">;
  acknowledgedWarnings: readonly FramePublicationQualityAcknowledgement[];
}) {
  const quality = evaluation.quality;

  return (
    <section className="rounded-md border border-zinc-200 bg-white p-4">
      <h2 className="text-xl font-bold tracking-normal text-zinc-950">
        Qualité de la publication
      </h2>
      <p className="mt-2 text-sm font-semibold text-zinc-700">
        {quality.canProceedToPublicationValidation
          ? "La publication peut être confirmée."
          : "La publication ne peut pas encore être confirmée."}
      </p>
      {quality.blockers.length > 0 ? (
        <div className="mt-4 rounded-md border border-red-200 bg-red-50 p-3">
          <h3 className="text-sm font-bold text-red-950">
            Corrections obligatoires
          </h3>
          <ul className="mt-2 list-disc space-y-2 pl-5 text-sm text-red-950">
            {quality.blockers.map((blocker) => (
              <li key={`${blocker.code}-${blocker.fields.join("-")}`}>
                {blocker.message}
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
          <ul className="mt-3 grid gap-3 text-sm text-amber-950">
            {quality.warnings.map((warning) => {
              const id = `frame-quality-warning-${warning.code}`;
              const checked = acknowledgedWarnings.some(
                (acknowledgement) =>
                  acknowledgement.code === warning.code &&
                  acknowledgement.fingerprint === warning.fingerprint,
              );

              return (
                <li key={`${warning.code}-${warning.fingerprint}`}>
                  <p className="font-semibold">{warning.message}</p>
                  <div className="mt-2">
                    <input
                      id={id}
                      type="checkbox"
                      name="qualityWarningAcknowledgement"
                      value={createFrameQualityAcknowledgementValue(warning)}
                      defaultChecked={checked}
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
      <QualityIssueList
        title="Avertissements reconnus"
        messages={quality.acknowledgedWarnings.map((warning) => warning.message)}
      />
      <QualityIssueList
        title="Avertissements non reconnus"
        messages={quality.unacknowledgedWarnings.map(
          (warning) => warning.message,
        )}
      />
      <QualityIssueList
        title="Reconnaissances devenues obsolètes"
        messages={quality.staleAcknowledgements.map(
          (acknowledgement) => FRAME_WARNING_LABELS[acknowledgement.code],
        )}
      />
    </section>
  );
}

function QualityIssueList({
  title,
  messages,
}: {
  title: string;
  messages: readonly string[];
}) {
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

function SubmitButton({
  intent,
  label,
  pendingLabel,
  disabled = false,
  primary = false,
}: {
  intent: "preview" | "publish";
  label: string;
  pendingLabel: string;
  disabled?: boolean;
  primary?: boolean;
}) {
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

export function ProviderProductFramePublicationForm({
  action,
  initialState,
  initialEvaluation,
  marketOffer,
}: {
  action: FramePublicationAction;
  initialState: ProviderProductComponentPublicationActionState;
  initialEvaluation:
    ProviderProductComponentPublicationEvaluationResultFor<"frame">;
  marketOffer: ProviderProductMarketOfferPresentation;
}) {
  const initialValues = createFramePublicationFormValues(
    initialState,
    initialEvaluation.draft,
  );
  const [scalarValues, setScalarValues] = useState(initialValues.scalar);
  const [repeatedValues, setRepeatedValues] = useState(
    initialValues.repeated,
  );
  const [lastSuccessfulPreview, setLastSuccessfulPreview] =
    useState<LastSuccessfulFramePublicationPreview | null>(() =>
      successfulFramePublicationPreview(initialState),
    );
  const actionWithPreviewMemory = useCallback(
    async (
      previousState: ProviderProductComponentPublicationActionState,
      formData: FormData,
    ) => {
      const nextState = await action(previousState, formData);
      const successfulPreview =
        successfulFramePublicationPreview(nextState);

      if (successfulPreview) {
        setLastSuccessfulPreview(successfulPreview);
        const previewValues =
          createFramePublicationParsedFormPrefill(
            successfulPreview.parsedForm,
          );
        setScalarValues(previewValues.scalar);
        setRepeatedValues(previewValues.repeated);
      }

      return nextState;
    },
    [action],
  );
  const [state, formAction] = useActionState(
    actionWithPreviewMemory,
    initialState,
  );
  const displayedPreview = resolveFramePublicationDisplayedPreview({
    state,
    lastSuccessfulPreview,
    initialEvaluation,
  });
  const hasValidatedPreview = hasValidatedFramePublicationPreview({
    state,
    lastSuccessfulPreview,
  });
  const evaluation = displayedPreview.evaluation;
  const acknowledgedWarnings =
    displayedPreview.parsedForm?.executionArguments.input
      .acknowledgedQualityWarnings ?? [];
  const draft = evaluation.draft;
  const published = state.kind === "published";

  if (published) {
    return <ProviderProductComponentPublicationFeedback state={state} />;
  }

  return (
    <form action={formAction} className="flex flex-col gap-6">
      <ProviderProductComponentPublicationFeedback state={state} />
      <ProviderProductMarketOfferCard offer={marketOffer} />
      <ReadinessSection draft={draft} />
      <QualitySection
        evaluation={evaluation}
        acknowledgedWarnings={acknowledgedWarnings}
      />

      <section className="rounded-md border border-zinc-200 bg-zinc-50 p-4">
        <h2 className="text-xl font-bold tracking-normal text-zinc-950">
          Identité publique
        </h2>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {COMMON_FIELDS.map((field) => (
            <ScalarField
              key={field.name}
              field={field}
              value={scalarValues[field.name]}
              draftField={draft.identity[field.name]}
              onChange={(value) =>
                setScalarValues((current) => ({
                  ...current,
                  [field.name]: value,
                }))
              }
            />
          ))}
        </div>
      </section>

      <section className="rounded-md border border-zinc-200 bg-zinc-50 p-4">
        <h2 className="text-xl font-bold tracking-normal text-zinc-950">
          Spécifications frame
        </h2>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {SPECIFICATION_FIELDS.map((field) => (
            <ScalarField
              key={field.name}
              field={field}
              value={scalarValues[field.name]}
              draftField={draft.specifications[field.name]}
              onChange={(value) =>
                setScalarValues((current) => ({
                  ...current,
                  [field.name]: value,
                }))
              }
            />
          ))}
          {REPEATED_FIELDS.map((field) => (
            <RepeatedField
              key={field.name}
              field={field}
              values={repeatedValues[field.name]}
              draftField={draft.specifications[field.name]}
              onAdd={() =>
                setRepeatedValues((current) =>
                  appendFramePublicationRepeatedValue(current, field.name),
                )
              }
              onRemove={(index) =>
                setRepeatedValues((current) =>
                  removeFramePublicationRepeatedValue(
                    current,
                    field.name,
                    index,
                  ),
                )
              }
              onChange={(index, value) =>
                setRepeatedValues((current) =>
                  updateFramePublicationRepeatedValue(
                    current,
                    field.name,
                    index,
                    value,
                  ),
                )
              }
            />
          ))}
        </div>
      </section>

      <section className="rounded-md border border-zinc-200 bg-white p-4">
        <h2 className="text-xl font-bold tracking-normal text-zinc-950">
          Publication
        </h2>
        <p className="mt-2 text-sm font-semibold text-zinc-700">
          La publication crée la frame dans le catalogue public. Vérifiez la
          preview et reconnaissez les avertissements avant de confirmer.
        </p>
        <div className="mt-4 rounded-md border border-amber-200 bg-amber-50 p-3">
          <input
            id="confirm-frame-publication"
            name="confirmPublication"
            type="checkbox"
            value="on"
            className="h-4 w-4 rounded border-zinc-400"
          />
          <label
            htmlFor="confirm-frame-publication"
            className="ml-2 align-middle text-sm font-semibold text-amber-950"
          >
            Je confirme la création et la publication de cette frame dans le
            catalogue public.
          </label>
        </div>
      </section>

      <div className="flex flex-col gap-2 sm:flex-row">
        <SubmitButton
          intent="preview"
          label="Recalculer la preview"
          pendingLabel="Recalcul en cours"
        />
        <SubmitButton
          intent="publish"
          label="Publier la frame"
          pendingLabel="Publication en cours"
          disabled={
            !hasValidatedPreview ||
            !evaluation.quality.canProceedToPublicationValidation
          }
          primary
        />
      </div>
    </form>
  );
}
