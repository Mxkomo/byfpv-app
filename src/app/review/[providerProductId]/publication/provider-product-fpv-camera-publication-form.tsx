"use client";

import { useActionState, useCallback, useState } from "react";
import { useFormStatus } from "react-dom";
import {
  ProviderProductMarketOfferCard,
  type ProviderProductMarketOfferPresentation,
} from "../../../../features/provider-product-market-offer-presentation/provider-product-market-offer-card";
import type {
  FpvCameraPublicationQualityAcknowledgement,
  FpvCameraPublicationQualityWarning,
} from "../../../../server/fpv-camera-publication-quality";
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
  FpvCameraProviderProductPublicationDraft,
} from "../../../../server/provider-publication-readiness";
import { ProviderProductComponentPublicationFeedback } from "./provider-product-component-publication-feedback";
import { ProviderProductPublicationTechnicalSummary } from "./provider-product-publication-technical-summary";
import {
  createFpvCameraPublicationDraftPrefill,
  createFpvCameraPublicationParsedFormPrefill,
  draftFieldPrefillLabel,
  type FpvCameraPublicationPrefillValues,
  PUBLICATION_SLUG_HELP,
  resolveProviderProductPublicationFormPrefill,
} from "./provider-product-component-publication-prefill";

type FpvCameraPublicationAction = (
  state: ProviderProductComponentPublicationActionState,
  formData: FormData,
) => Promise<ProviderProductComponentPublicationActionState>;

type FpvCameraIdentityFieldName =
  | "brand"
  | "model"
  | "slug"
  | "description"
  | "imageUrl";

type FpvCameraSpecificationFieldName =
  | "camera_type"
  | "video_system"
  | "sensor_type"
  | "aspect_ratio"
  | "video_resolution"
  | "frame_rate_fps"
  | "field_of_view_degrees"
  | "min_input_voltage_volts"
  | "max_input_voltage_volts"
  | "camera_format"
  | "camera_width_mm"
  | "camera_weight_grams";

type FpvCameraFieldName =
  | FpvCameraIdentityFieldName
  | FpvCameraSpecificationFieldName;

type FpvCameraFieldDefinition = Readonly<{
  name: FpvCameraFieldName;
  label: string;
  inputType: "text" | "number" | "textarea" | "url";
  unit?: "V" | "mm" | "g" | "fps" | "°";
  min?: string;
  step?: string;
}>;

export type LastSuccessfulFpvCameraPublicationPreview = Readonly<{
  evaluation:
    ProviderProductComponentPublicationEvaluationResultFor<"fpv-camera">;
  parsedForm:
    ParsedProviderProductComponentPublicationFormFor<"fpv-camera">;
}>;

const EMPTY_VALUES: FpvCameraPublicationPrefillValues = {
  brand: "",
  model: "",
  slug: "",
  description: "",
  imageUrl: "",
  camera_type: "",
  video_system: "",
  sensor_type: "",
  aspect_ratio: "",
  video_resolution: "",
  frame_rate_fps: "",
  field_of_view_degrees: "",
  min_input_voltage_volts: "",
  max_input_voltage_volts: "",
  camera_format: "",
  camera_width_mm: "",
  low_light_supported: "",
  camera_weight_grams: "",
  video_ecosystem: "",
};

const IDENTITY_FIELDS = [
  { name: "brand", label: "Marque", inputType: "text" },
  { name: "model", label: "Modèle", inputType: "text" },
  { name: "slug", label: "Slug public", inputType: "text" },
  { name: "description", label: "Description", inputType: "textarea" },
  { name: "imageUrl", label: "URL de l'image", inputType: "url" },
] as const satisfies readonly FpvCameraFieldDefinition[];

const SPECIFICATION_FIELDS = [
  { name: "camera_type", label: "Type de caméra", inputType: "text" },
  { name: "video_system", label: "Système vidéo", inputType: "text" },
  { name: "sensor_type", label: "Capteur", inputType: "text" },
  { name: "aspect_ratio", label: "Format d’image", inputType: "text" },
  { name: "video_resolution", label: "Résolution vidéo", inputType: "text" },
  {
    name: "frame_rate_fps",
    label: "Fréquence d’images",
    inputType: "number",
    unit: "fps",
    min: "1",
    step: "1",
  },
  {
    name: "field_of_view_degrees",
    label: "Champ de vision",
    inputType: "number",
    unit: "°",
    min: "0.01",
    step: "any",
  },
  {
    name: "min_input_voltage_volts",
    label: "Tension d’alimentation minimale",
    inputType: "number",
    unit: "V",
    min: "0.01",
    step: "any",
  },
  {
    name: "max_input_voltage_volts",
    label: "Tension d’alimentation maximale",
    inputType: "number",
    unit: "V",
    min: "0.01",
    step: "any",
  },
  { name: "camera_format", label: "Format de boîtier", inputType: "text" },
  {
    name: "camera_width_mm",
    label: "Largeur du boîtier",
    inputType: "number",
    unit: "mm",
    min: "0.01",
    step: "any",
  },
  {
    name: "camera_weight_grams",
    label: "Poids",
    inputType: "number",
    unit: "g",
    min: "0.01",
    step: "any",
  },
] as const satisfies readonly FpvCameraFieldDefinition[];

const FPV_CAMERA_FIELD_LABELS: Readonly<Record<string, string>> = {
  "identity.brand": "Marque",
  "identity.model": "Modèle",
  "identity.slug": "Slug public",
  "identity.description": "Description",
  "identity.imageUrl": "URL de l'image",
  "specifications.camera_type": "Type de caméra",
  "specifications.video_system": "Système vidéo",
  "specifications.sensor_type": "Capteur",
  "specifications.aspect_ratio": "Format d’image",
  "specifications.video_resolution": "Résolution vidéo",
  "specifications.frame_rate_fps": "Fréquence d’images",
  "specifications.field_of_view_degrees": "Champ de vision",
  "specifications.min_input_voltage_volts": "Tension d’alimentation minimale",
  "specifications.max_input_voltage_volts": "Tension d’alimentation maximale",
  "specifications.camera_format": "Format de boîtier",
  "specifications.camera_width_mm": "Largeur du boîtier",
  "specifications.low_light_supported": "Basse lumière",
  "specifications.camera_weight_grams": "Poids",
  "specifications.video_ecosystem": "Écosystème vidéo",
};

const FPV_CAMERA_WARNING_LABELS = {
  "missing-fpv-camera-title-signal":
    "Le titre ne contient pas de signal caméra FPV clair.",
  "classification-unknown":
    "La classification du produit reste incertaine.",
  "confirmed-value-differs-from-extraction":
    "Une valeur confirmée diffère de l'extraction courante.",
} as const;

function parsedFpvCameraForm(
  state: ProviderProductComponentPublicationActionState,
): ParsedProviderProductComponentPublicationFormFor<"fpv-camera"> | null {
  return state.kind === "validated-preview" &&
    state.category === "fpv-camera"
    ? state.parsedForm
    : null;
}

function successfulFpvCameraPublicationPreview(
  state: ProviderProductComponentPublicationActionState,
): LastSuccessfulFpvCameraPublicationPreview | null {
  const parsedForm = parsedFpvCameraForm(state);

  return parsedForm &&
    state.kind === "validated-preview" &&
    state.category === "fpv-camera"
    ? { evaluation: state.evaluation, parsedForm }
    : null;
}

export function resolveFpvCameraPublicationDisplayedPreview({
  state,
  lastSuccessfulPreview,
  initialEvaluation,
}: Readonly<{
  state: ProviderProductComponentPublicationActionState;
  lastSuccessfulPreview:
    LastSuccessfulFpvCameraPublicationPreview | null;
  initialEvaluation:
    ProviderProductComponentPublicationEvaluationResultFor<"fpv-camera">;
}>) {
  return (
    successfulFpvCameraPublicationPreview(state) ??
    lastSuccessfulPreview ?? {
      evaluation: initialEvaluation,
      parsedForm: null,
    }
  );
}

export function hasValidatedFpvCameraPublicationPreview({
  state,
  lastSuccessfulPreview,
  previewIsCurrent,
}: Readonly<{
  state: ProviderProductComponentPublicationActionState;
  lastSuccessfulPreview:
    LastSuccessfulFpvCameraPublicationPreview | null;
  previewIsCurrent: boolean;
}>) {
  return (
    previewIsCurrent &&
    (successfulFpvCameraPublicationPreview(state) !== null ||
      lastSuccessfulPreview !== null)
  );
}

export function createFpvCameraPublicationFormValues(
  state: ProviderProductComponentPublicationActionState,
  initialDraft?: FpvCameraProviderProductPublicationDraft,
  lastSuccessfulPreview:
    LastSuccessfulFpvCameraPublicationPreview | null = null,
) {
  const parsedForm = parsedFpvCameraForm(state);

  return resolveProviderProductPublicationFormPrefill({
    currentPreview: parsedForm
      ? createFpvCameraPublicationParsedFormPrefill(parsedForm)
      : null,
    lastSuccessfulPreview: lastSuccessfulPreview
      ? createFpvCameraPublicationParsedFormPrefill(
          lastSuccessfulPreview.parsedForm,
        )
      : null,
    scanPrefill: initialDraft
      ? createFpvCameraPublicationDraftPrefill(initialDraft)
      : EMPTY_VALUES,
  });
}

export function createFpvCameraQualityAcknowledgementValue(
  warning: FpvCameraPublicationQualityWarning,
) {
  return JSON.stringify({
    code: warning.code,
    fingerprint: warning.fingerprint,
  } satisfies FpvCameraPublicationQualityAcknowledgement);
}

function draftField(
  draft: FpvCameraProviderProductPublicationDraft,
  name: FpvCameraFieldName,
): DraftField<string | number | null> {
  switch (name) {
    case "brand":
    case "model":
    case "slug":
    case "description":
    case "imageUrl":
      return draft.identity[name];
    case "camera_type":
    case "video_system":
    case "sensor_type":
    case "aspect_ratio":
    case "video_resolution":
    case "frame_rate_fps":
    case "field_of_view_degrees":
    case "min_input_voltage_volts":
    case "max_input_voltage_volts":
    case "camera_format":
    case "camera_width_mm":
    case "camera_weight_grams":
      return draft.specifications[name];
  }
}

function Field({
  field,
  value,
  draft,
  onChange,
}: Readonly<{
  field: FpvCameraFieldDefinition;
  value: string;
  draft: FpvCameraProviderProductPublicationDraft;
  onChange: (value: string) => void;
}>) {
  const sourceField = draftField(draft, field.name);
  const id = `fpv-camera-publication-${field.name}`;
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
            aria-label="Aperçu de l'image de la caméra FPV"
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

function LowLightField({
  draft,
  value,
  onChange,
}: Readonly<{
  draft: FpvCameraProviderProductPublicationDraft;
  value: string;
  onChange: (value: string) => void;
}>) {
  const sourceField = draft.specifications.low_light_supported;
  const id = "fpv-camera-publication-low_light_supported";

  return (
    <div className="rounded-md border border-zinc-200 bg-white p-4">
      <label htmlFor={id} className="text-sm font-semibold text-zinc-800">
        Basse lumière
      </label>
      <select
        id={id}
        name="low_light_supported"
        value={value}
        onChange={(event) => onChange(event.currentTarget.value)}
        className="mt-2 min-h-10 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 outline-none focus:ring-2 focus:ring-zinc-300"
      >
        <option value="">Non communiqué</option>
        <option value="true">Oui</option>
        <option value="false">Non</option>
      </select>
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
}

/** Optional: empty = unknown, never blocks the publication. Must agree with
 * the video system (analog ⇔ analog, DJI / Walksnail / HDZero ⇔ digital):
 * the publish schema refuses a mismatch. */
function VideoEcosystemField({
  draft,
  value,
  onChange,
}: Readonly<{
  draft: FpvCameraProviderProductPublicationDraft;
  value: string;
  onChange: (value: string) => void;
}>) {
  const sourceField = draft.specifications.video_ecosystem;
  const id = "fpv-camera-publication-video_ecosystem";

  return (
    <div className="rounded-md border border-zinc-200 bg-white p-4">
      <label htmlFor={id} className="text-sm font-semibold text-zinc-800">
        Écosystème vidéo
      </label>
      <select
        id={id}
        name="video_ecosystem"
        value={value}
        onChange={(event) => onChange(event.currentTarget.value)}
        className="mt-2 min-h-10 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 outline-none focus:ring-2 focus:ring-zinc-300"
      >
        <option value="">Non communiqué</option>
        <option value="analog">Analogique</option>
        <option value="dji">DJI</option>
        <option value="walksnail">Walksnail</option>
        <option value="hdzero">HDZero</option>
      </select>
      <p className="mt-2 text-xs font-semibold text-zinc-600">
        {draftFieldPrefillLabel(sourceField)}
      </p>
      <p className="mt-1 text-xs text-zinc-600">
        Facultatif. Doit correspondre au système vidéo : analogique pour une caméra analogique, DJI, Walksnail ou HDZero pour une caméra numérique.
      </p>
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
            <li key={value}>{FPV_CAMERA_FIELD_LABELS[value] ?? value}</li>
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
}: Readonly<{ draft: FpvCameraProviderProductPublicationDraft }>) {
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
    ProviderProductComponentPublicationEvaluationResultFor<"fpv-camera">;
  acknowledgedWarnings: readonly FpvCameraPublicationQualityAcknowledgement[];
  onAcknowledgementChange: (
    acknowledgement: FpvCameraPublicationQualityAcknowledgement,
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
              } satisfies FpvCameraPublicationQualityAcknowledgement;
              const checked = acknowledgedWarnings.some(
                (candidate) =>
                  candidate.code === acknowledgement.code &&
                  candidate.fingerprint === acknowledgement.fingerprint,
              );
              const id = `fpv-camera-quality-warning-${warning.code}`;

              return (
                <li key={`${warning.code}-${warning.fingerprint}`}>
                  <p className="font-semibold">{warning.message}</p>
                  <div className="mt-2">
                    <input
                      id={id}
                      type="checkbox"
                      name="qualityWarningAcknowledgement"
                      value={createFpvCameraQualityAcknowledgementValue(
                        warning,
                      )}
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
            FPV_CAMERA_WARNING_LABELS[acknowledgement.code],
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

export function ProviderProductFpvCameraPublicationForm({
  action,
  initialState,
  initialEvaluation,
  marketOffer,
  structuredSourceRevision = 1,
}: Readonly<{
  action: FpvCameraPublicationAction;
  initialState: ProviderProductComponentPublicationActionState;
  initialEvaluation:
    ProviderProductComponentPublicationEvaluationResultFor<"fpv-camera">;
  marketOffer: ProviderProductMarketOfferPresentation;
  structuredSourceRevision?: number | null;
}>) {
  const initialValues = createFpvCameraPublicationFormValues(
    initialState,
    initialEvaluation.draft,
  );
  const initialPreview = successfulFpvCameraPublicationPreview(initialState);
  const [values, setValues] = useState(initialValues);
  const [lastSuccessfulPreview, setLastSuccessfulPreview] =
    useState<LastSuccessfulFpvCameraPublicationPreview | null>(
      initialPreview,
    );
  const [previewIsCurrent, setPreviewIsCurrent] = useState(
    initialPreview !== null,
  );
  const [acknowledgedWarnings, setAcknowledgedWarnings] = useState<
    readonly FpvCameraPublicationQualityAcknowledgement[]
  >(
    () =>
      parsedFpvCameraForm(initialState)?.executionArguments.input
        .acknowledgedQualityWarnings ?? [],
  );
  const actionWithPreviewMemory = useCallback(
    async (
      previousState: ProviderProductComponentPublicationActionState,
      formData: FormData,
    ) => {
      const nextState = await action(previousState, formData);
      const successfulPreview =
        successfulFpvCameraPublicationPreview(nextState);

      if (successfulPreview) {
        setLastSuccessfulPreview(successfulPreview);
        setPreviewIsCurrent(true);
        setValues(
          createFpvCameraPublicationParsedFormPrefill(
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
  const displayedPreview = resolveFpvCameraPublicationDisplayedPreview({
    state,
    lastSuccessfulPreview,
    initialEvaluation,
  });
  const hasValidatedPreview = hasValidatedFpvCameraPublicationPreview({
    state,
    lastSuccessfulPreview,
    previewIsCurrent,
  });
  const evaluation = displayedPreview.evaluation;

  if (state.kind === "published") {
    return <ProviderProductComponentPublicationFeedback state={state} />;
  }

  const updateValue = (name: FpvCameraFieldName, value: string) => {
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

      <section className="rounded-md border border-zinc-200 bg-zinc-50 p-4">
        <h2 className="text-xl font-bold tracking-normal text-zinc-950">
          Caractéristiques
        </h2>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {SPECIFICATION_FIELDS.map((field) => (
            <Field
              key={field.name}
              field={field}
              value={values[field.name]}
              draft={evaluation.draft}
              onChange={(value) => updateValue(field.name, value)}
            />
          ))}
          <LowLightField
            draft={evaluation.draft}
            value={values.low_light_supported}
            onChange={(value) => {
              setPreviewIsCurrent(false);
              setValues((current) => ({
                ...current,
                low_light_supported: value,
              }));
            }}
          />
          <VideoEcosystemField
            draft={evaluation.draft}
            value={values.video_ecosystem}
            onChange={(value) => {
              setPreviewIsCurrent(false);
              setValues((current) => ({
                ...current,
                video_ecosystem: value,
              }));
            }}
          />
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
          publier la caméra FPV.
        </p>
        <div className="mt-4 rounded-md border border-amber-200 bg-amber-50 p-3">
          <input
            id="confirm-fpv-camera-publication"
            name="confirmPublication"
            type="checkbox"
            value="on"
            className="h-4 w-4 rounded border-zinc-400"
          />
          <label
            htmlFor="confirm-fpv-camera-publication"
            className="ml-2 align-middle text-sm font-semibold text-amber-950"
          >
            Je confirme la création et la publication de cette caméra FPV
            dans le catalogue public.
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
          label="Publier la caméra FPV"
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
