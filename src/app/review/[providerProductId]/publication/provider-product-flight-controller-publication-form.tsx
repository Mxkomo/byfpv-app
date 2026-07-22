"use client";

import { useActionState, useCallback, useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import {
  ProviderProductMarketOfferCard,
  type ProviderProductMarketOfferPresentation,
} from "../../../../features/provider-product-market-offer-presentation/provider-product-market-offer-card";
import type {
  FlightControllerPublicationQualityAcknowledgement,
  FlightControllerPublicationQualityWarning,
} from "../../../../server/flight-controller-publication-quality";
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
  FlightControllerProviderProductPublicationDraft,
} from "../../../../server/provider-publication-readiness";
import { ProviderProductComponentPublicationFeedback } from "./provider-product-component-publication-feedback";
import {
  createFlightControllerPublicationDraftPrefill,
  createFlightControllerPublicationParsedFormPrefill,
  draftFieldPrefillLabel,
  type FlightControllerPublicationPrefillValues,
  PUBLICATION_SLUG_HELP,
  resolveProviderProductPublicationFormPrefill,
} from "./provider-product-component-publication-prefill";

type FlightControllerPublicationAction = (
  state: ProviderProductComponentPublicationActionState,
  formData: FormData,
) => Promise<ProviderProductComponentPublicationActionState>;

export async function executeFlightControllerPublicationAction(
  action: FlightControllerPublicationAction,
  previousState: ProviderProductComponentPublicationActionState,
  formData: FormData,
) {
  return action(previousState, formData);
}

type FlightControllerIdentityFieldName =
  | "brand"
  | "model"
  | "slug"
  | "description"
  | "imageUrl";

type FlightControllerSpecificationFieldName =
  | "controller_type"
  | "mcu"
  | "gyro"
  | "uart_count"
  | "motor_output_count"
  | "min_battery_cells"
  | "max_battery_cells"
  | "mount_pattern_mm"
  | "firmware"
  | "has_osd"
  | "blackbox_storage_mb"
  | "has_barometer"
  | "fc_weight_grams";

type FlightControllerFieldName =
  | FlightControllerIdentityFieldName
  | FlightControllerSpecificationFieldName;

type FlightControllerBooleanFieldName = "has_osd" | "has_barometer";
type FlightControllerBooleanFieldValue = "" | "true" | "false";
type FlightControllerScalarFieldName = Exclude<
  FlightControllerFieldName,
  FlightControllerBooleanFieldName
>;

type FlightControllerScalarFieldDefinition = Readonly<{
  name: FlightControllerScalarFieldName;
  label: string;
  inputType: "text" | "number" | "textarea" | "url";
  unit?: "S" | "Mo" | "g";
  min?: string;
  step?: string;
  help?: string;
}>;

export type LastSuccessfulFlightControllerPublicationPreview = Readonly<{
  evaluation:
    ProviderProductComponentPublicationEvaluationResultFor<"flight-controller">;
  parsedForm:
    ParsedProviderProductComponentPublicationFormFor<"flight-controller">;
}>;

const EMPTY_VALUES: FlightControllerPublicationPrefillValues = {
  brand: "",
  model: "",
  slug: "",
  description: "",
  imageUrl: "",
  controller_type: "",
  mcu: "",
  gyro: "",
  uart_count: "",
  motor_output_count: "",
  min_battery_cells: "",
  max_battery_cells: "",
  mount_pattern_mm: "",
  firmware: "",
  has_osd: "",
  blackbox_storage_mb: "",
  has_barometer: "",
  fc_weight_grams: "",
};

const IDENTITY_FIELDS = [
  { name: "brand", label: "Marque", inputType: "text" },
  { name: "model", label: "Modèle", inputType: "text" },
  { name: "slug", label: "Slug public", inputType: "text" },
  { name: "description", label: "Description", inputType: "textarea" },
  { name: "imageUrl", label: "URL de l'image", inputType: "url" },
] as const satisfies readonly FlightControllerScalarFieldDefinition[];

const SPECIFICATION_FIELDS = [
  {
    name: "controller_type",
    label: "Type de contrôleur",
    inputType: "text",
  },
  { name: "mcu", label: "MCU / processeur", inputType: "text" },
  { name: "gyro", label: "Gyroscope", inputType: "text" },
  {
    name: "uart_count",
    label: "Nombre d’UART",
    inputType: "number",
    min: "1",
    step: "1",
  },
  {
    name: "motor_output_count",
    label: "Nombre de sorties moteur",
    inputType: "number",
    min: "1",
    step: "1",
  },
  {
    name: "min_battery_cells",
    label: "Cellules batterie minimales",
    inputType: "number",
    unit: "S",
    min: "1",
    step: "1",
  },
  {
    name: "max_battery_cells",
    label: "Cellules batterie maximales",
    inputType: "number",
    unit: "S",
    min: "1",
    step: "1",
    help: "La valeur maximale doit être supérieure ou égale à la valeur minimale.",
  },
  {
    name: "mount_pattern_mm",
    label: "Entraxe de montage",
    inputType: "text",
  },
  { name: "firmware", label: "Firmware", inputType: "text" },
  {
    name: "blackbox_storage_mb",
    label: "Stockage Blackbox en Mo",
    inputType: "number",
    unit: "Mo",
    min: "1",
    step: "1",
  },
  {
    name: "fc_weight_grams",
    label: "Poids du contrôleur en grammes",
    inputType: "number",
    unit: "g",
    min: "0.01",
    step: "any",
  },
] as const satisfies readonly FlightControllerScalarFieldDefinition[];

const FLIGHT_CONTROLLER_FIELD_LABELS: Readonly<Record<string, string>> = {
  "identity.brand": "Marque",
  "identity.model": "Modèle",
  "identity.slug": "Slug public",
  "identity.description": "Description",
  "identity.imageUrl": "URL de l'image",
  "specifications.controller_type": "Type de contrôleur",
  "specifications.mcu": "MCU / processeur",
  "specifications.gyro": "Gyroscope",
  "specifications.uart_count": "Nombre d’UART",
  "specifications.motor_output_count": "Nombre de sorties moteur",
  "specifications.min_battery_cells": "Cellules batterie minimales",
  "specifications.max_battery_cells": "Cellules batterie maximales",
  "specifications.mount_pattern_mm": "Entraxe de montage",
  "specifications.firmware": "Firmware",
  "specifications.has_osd": "OSD intégré",
  "specifications.blackbox_storage_mb": "Stockage Blackbox en Mo",
  "specifications.has_barometer": "Baromètre intégré",
  "specifications.fc_weight_grams": "Poids du contrôleur",
};

const FLIGHT_CONTROLLER_WARNING_LABELS = {
  "missing-flight-controller-title-signal":
    "Le titre ne contient pas de signal Flight Controller clair.",
  "classification-unknown":
    "La classification du produit reste incertaine.",
  "unconfirmed-mcu": "Le MCU doit encore être confirmé.",
  "unconfirmed-gyro": "Le gyroscope doit encore être confirmé.",
  "unconfirmed-mount-pattern":
    "L’entraxe de montage doit encore être confirmé.",
  "confirmed-value-differs-from-extraction":
    "Une valeur confirmée diffère de l'extraction courante.",
} as const;

function parsedFlightControllerForm(
  state: ProviderProductComponentPublicationActionState,
): ParsedProviderProductComponentPublicationFormFor<"flight-controller"> | null {
  return state.kind === "validated-preview" &&
    state.category === "flight-controller"
    ? state.parsedForm
    : null;
}

function successfulFlightControllerPublicationPreview(
  state: ProviderProductComponentPublicationActionState,
): LastSuccessfulFlightControllerPublicationPreview | null {
  const parsedForm = parsedFlightControllerForm(state);

  return parsedForm &&
    state.kind === "validated-preview" &&
    state.category === "flight-controller"
    ? { evaluation: state.evaluation, parsedForm }
    : null;
}

export function resolveFlightControllerPublicationDisplayedPreview({
  state,
  lastSuccessfulPreview,
  initialEvaluation,
}: Readonly<{
  state: ProviderProductComponentPublicationActionState;
  lastSuccessfulPreview:
    LastSuccessfulFlightControllerPublicationPreview | null;
  initialEvaluation:
    ProviderProductComponentPublicationEvaluationResultFor<"flight-controller">;
}>) {
  return (
    successfulFlightControllerPublicationPreview(state) ??
    lastSuccessfulPreview ?? {
      evaluation: initialEvaluation,
      parsedForm: null,
    }
  );
}

export function hasValidatedFlightControllerPublicationPreview({
  state,
  lastSuccessfulPreview,
  previewIsCurrent,
}: Readonly<{
  state: ProviderProductComponentPublicationActionState;
  lastSuccessfulPreview:
    LastSuccessfulFlightControllerPublicationPreview | null;
  previewIsCurrent: boolean;
}>) {
  return (
    previewIsCurrent &&
    (successfulFlightControllerPublicationPreview(state) !== null ||
      lastSuccessfulPreview !== null)
  );
}

export function createFlightControllerPublicationFormValues(
  state: ProviderProductComponentPublicationActionState,
  initialDraft?: FlightControllerProviderProductPublicationDraft,
  lastSuccessfulPreview:
    LastSuccessfulFlightControllerPublicationPreview | null = null,
) {
  const parsedForm = parsedFlightControllerForm(state);

  return resolveProviderProductPublicationFormPrefill({
    currentPreview: parsedForm
      ? createFlightControllerPublicationParsedFormPrefill(parsedForm)
      : null,
    lastSuccessfulPreview: lastSuccessfulPreview
      ? createFlightControllerPublicationParsedFormPrefill(
          lastSuccessfulPreview.parsedForm,
        )
      : null,
    scanPrefill: initialDraft
      ? createFlightControllerPublicationDraftPrefill(initialDraft)
      : EMPTY_VALUES,
  });
}

export type FlightControllerPublicationFormControlState = Readonly<{
  values: FlightControllerPublicationPrefillValues;
  previewIsCurrent: boolean;
}>;

export function updateFlightControllerBooleanFormControlState(
  current: FlightControllerPublicationFormControlState,
  name: FlightControllerBooleanFieldName,
  value: FlightControllerBooleanFieldValue,
): FlightControllerPublicationFormControlState {
  return {
    values:
      name === "has_osd"
        ? { ...current.values, has_osd: value }
        : { ...current.values, has_barometer: value },
    previewIsCurrent: false,
  };
}

export function reconcileFlightControllerPublicationFormControlState(
  current: FlightControllerPublicationFormControlState,
  nextState: ProviderProductComponentPublicationActionState,
): FlightControllerPublicationFormControlState {
  const successfulPreview =
    successfulFlightControllerPublicationPreview(nextState);

  return successfulPreview
    ? {
        values: createFlightControllerPublicationParsedFormPrefill(
          successfulPreview.parsedForm,
        ),
        previewIsCurrent: true,
      }
    : current;
}

export function createFlightControllerQualityAcknowledgementValue(
  warning: FlightControllerPublicationQualityWarning,
) {
  return JSON.stringify({
    code: warning.code,
    fingerprint: warning.fingerprint,
  } satisfies FlightControllerPublicationQualityAcknowledgement);
}

function createFlightControllerQualityWarningId(
  warning: FlightControllerPublicationQualityWarning,
) {
  const safeFingerprint = warning.fingerprint.replace(
    /[^A-Za-z0-9_-]/g,
    "-",
  );

  return `flight-controller-quality-warning-${warning.code}-${safeFingerprint}`;
}

function draftField(
  draft: FlightControllerProviderProductPublicationDraft,
  name: FlightControllerFieldName,
): DraftField<string | number | boolean | null> {
  switch (name) {
    case "brand":
    case "model":
    case "slug":
    case "description":
    case "imageUrl":
      return draft.identity[name];
    case "controller_type":
    case "mcu":
    case "gyro":
    case "uart_count":
    case "motor_output_count":
    case "min_battery_cells":
    case "max_battery_cells":
    case "mount_pattern_mm":
    case "firmware":
    case "has_osd":
    case "blackbox_storage_mb":
    case "has_barometer":
    case "fc_weight_grams":
      return draft.specifications[name];
  }
}

function Field({
  field,
  value,
  draft,
  onChange,
}: Readonly<{
  field: FlightControllerScalarFieldDefinition;
  value: string;
  draft: FlightControllerProviderProductPublicationDraft;
  onChange: (value: string) => void;
}>) {
  const sourceField = draftField(draft, field.name);
  const id = `flight-controller-publication-${field.name}`;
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
      {field.help ? (
        <p className="mt-2 text-xs leading-5 text-zinc-600">{field.help}</p>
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
            aria-label="Aperçu de l'image du contrôleur de vol"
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

function isFlightControllerBooleanFieldValue(
  value: string,
): value is FlightControllerBooleanFieldValue {
  return value === "" || value === "true" || value === "false";
}

function BooleanField({
  name,
  label,
  value,
  draft,
  onChange,
}: Readonly<{
  name: FlightControllerBooleanFieldName;
  label: string;
  value: string;
  draft: FlightControllerProviderProductPublicationDraft;
  onChange: (
    name: FlightControllerBooleanFieldName,
    value: FlightControllerBooleanFieldValue,
  ) => void;
}>) {
  const sourceField = draft.specifications[name];
  const id = `flight-controller-publication-${name}`;

  return (
    <div className="rounded-md border border-zinc-200 bg-white p-4">
      <label htmlFor={id} className="text-sm font-semibold text-zinc-800">
        {label}
      </label>
      <select
        id={id}
        name={name}
        value={value}
        required
        onChange={(event) => {
          const nextValue = event.currentTarget.value;
          if (isFlightControllerBooleanFieldValue(nextValue)) {
            onChange(name, nextValue);
          }
        }}
        className="mt-2 min-h-10 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 outline-none focus:ring-2 focus:ring-zinc-300"
      >
        <option value="">Sélectionner</option>
        <option value="true">Oui</option>
        <option value="false">Non</option>
      </select>
      <p className="mt-2 text-xs font-semibold text-zinc-600">
        {draftFieldPrefillLabel(sourceField)}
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
            <li key={value}>
              {FLIGHT_CONTROLLER_FIELD_LABELS[value] ?? value}
            </li>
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
}: Readonly<{ draft: FlightControllerProviderProductPublicationDraft }>) {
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
    ProviderProductComponentPublicationEvaluationResultFor<"flight-controller">;
  acknowledgedWarnings:
    readonly FlightControllerPublicationQualityAcknowledgement[];
  onAcknowledgementChange: (
    acknowledgement: FlightControllerPublicationQualityAcknowledgement,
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
              } satisfies FlightControllerPublicationQualityAcknowledgement;
              const checked = acknowledgedWarnings.some(
                (candidate) =>
                  candidate.code === acknowledgement.code &&
                  candidate.fingerprint === acknowledgement.fingerprint,
              );
              const id = createFlightControllerQualityWarningId(warning);

              return (
                <li key={`${warning.code}-${warning.fingerprint}`}>
                  <p className="font-semibold">{warning.message}</p>
                  <div className="mt-2">
                    <input
                      id={id}
                      type="checkbox"
                      name="qualityWarningAcknowledgement"
                      value={createFlightControllerQualityAcknowledgementValue(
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
            FLIGHT_CONTROLLER_WARNING_LABELS[acknowledgement.code],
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

export function ProviderProductFlightControllerPublicationForm({
  action,
  initialState,
  initialEvaluation,
  marketOffer,
}: Readonly<{
  action: FlightControllerPublicationAction;
  initialState: ProviderProductComponentPublicationActionState;
  initialEvaluation:
    ProviderProductComponentPublicationEvaluationResultFor<"flight-controller">;
  marketOffer: ProviderProductMarketOfferPresentation;
}>) {
  const initialValues = createFlightControllerPublicationFormValues(
    initialState,
    initialEvaluation.draft,
  );
  const initialPreview =
    successfulFlightControllerPublicationPreview(initialState);
  const [formControl, setFormControl] =
    useState<FlightControllerPublicationFormControlState>({
      values: initialValues,
      previewIsCurrent: initialPreview !== null,
    });
  const [lastSuccessfulPreview, setLastSuccessfulPreview] =
    useState<LastSuccessfulFlightControllerPublicationPreview | null>(
      initialPreview,
    );
  const [acknowledgedWarnings, setAcknowledgedWarnings] = useState<
    readonly FlightControllerPublicationQualityAcknowledgement[]
  >(
    () =>
      parsedFlightControllerForm(initialState)?.executionArguments.input
        .acknowledgedQualityWarnings ?? [],
  );
  const actionWithoutLocalSynchronization = useCallback(
    async (
      previousState: ProviderProductComponentPublicationActionState,
      formData: FormData,
    ) =>
      executeFlightControllerPublicationAction(
        action,
        previousState,
        formData,
      ),
    [action],
  );
  const [state, formAction] = useActionState(
    actionWithoutLocalSynchronization,
    initialState,
  );
  useEffect(() => {
    const successfulPreview =
      successfulFlightControllerPublicationPreview(state);

    if (!successfulPreview) return;

    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;

      setFormControl((current) =>
        reconcileFlightControllerPublicationFormControlState(current, state),
      );
      setLastSuccessfulPreview(successfulPreview);
      setAcknowledgedWarnings(
        successfulPreview.parsedForm.executionArguments.input
          .acknowledgedQualityWarnings ?? [],
      );
    });

    return () => {
      cancelled = true;
    };
  }, [state]);
  const displayedPreview =
    resolveFlightControllerPublicationDisplayedPreview({
      state,
      lastSuccessfulPreview,
      initialEvaluation,
    });
  const hasValidatedPreview =
    hasValidatedFlightControllerPublicationPreview({
      state,
      lastSuccessfulPreview,
      previewIsCurrent: formControl.previewIsCurrent,
    });
  const evaluation = displayedPreview.evaluation;

  if (state.kind === "published") {
    return <ProviderProductComponentPublicationFeedback state={state} />;
  }

  const updateValue = (
    name: FlightControllerScalarFieldName,
    value: string,
  ) => {
    setFormControl((current) => ({
      values: { ...current.values, [name]: value },
      previewIsCurrent: false,
    }));
  };

  const updateBooleanValue = (
    name: FlightControllerBooleanFieldName,
    value: FlightControllerBooleanFieldValue,
  ) => {
    setFormControl((current) =>
      updateFlightControllerBooleanFormControlState(current, name, value),
    );
  };

  return (
    <form action={formAction} className="flex flex-col gap-6">
      <ProviderProductComponentPublicationFeedback state={state} />
      <ProviderProductMarketOfferCard offer={marketOffer} />
      <ReadinessSection draft={evaluation.draft} />
      <QualitySection
        evaluation={evaluation}
        acknowledgedWarnings={acknowledgedWarnings}
        onAcknowledgementChange={(acknowledgement, checked) => {
          setFormControl((current) => ({
            ...current,
            previewIsCurrent: false,
          }));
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
              value={formControl.values[field.name]}
              draft={evaluation.draft}
              onChange={(value) => updateValue(field.name, value)}
            />
          ))}
        </div>
      </section>

      <section className="rounded-md border border-zinc-200 bg-zinc-50 p-4">
        <h2 className="text-xl font-bold tracking-normal text-zinc-950">
          Spécifications du contrôleur de vol
        </h2>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {SPECIFICATION_FIELDS.map((field) => (
            <Field
              key={field.name}
              field={field}
              value={formControl.values[field.name]}
              draft={evaluation.draft}
              onChange={(value) => updateValue(field.name, value)}
            />
          ))}
          <BooleanField
            name="has_osd"
            label="OSD intégré"
            value={formControl.values.has_osd}
            draft={evaluation.draft}
            onChange={updateBooleanValue}
          />
          <BooleanField
            name="has_barometer"
            label="Baromètre intégré"
            value={formControl.values.has_barometer}
            draft={evaluation.draft}
            onChange={updateBooleanValue}
          />
        </div>
      </section>

      <section className="rounded-md border border-zinc-200 bg-white p-4">
        <h2 className="text-xl font-bold tracking-normal text-zinc-950">
          Publication
        </h2>
        <p className="mt-2 text-sm font-semibold text-zinc-700">
          Vérifiez la preview et reconnaissez les avertissements avant de
          publier le contrôleur de vol.
        </p>
        <div className="mt-4 rounded-md border border-amber-200 bg-amber-50 p-3">
          <input
            id="confirm-flight-controller-publication"
            name="confirmPublication"
            type="checkbox"
            value="on"
            className="h-4 w-4 rounded border-zinc-400"
          />
          <label
            htmlFor="confirm-flight-controller-publication"
            className="ml-2 align-middle text-sm font-semibold text-amber-950"
          >
            Je confirme la création et la publication de ce contrôleur de vol
            dans le catalogue public.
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
          label="Publier le contrôleur de vol"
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
