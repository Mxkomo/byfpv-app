"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import type { FpvCameraSpecifications } from "../../../../features/catalog/fpv-camera-specifications";
import type { SaveProviderProductFpvCameraStructuredSpecSourceActionResult } from "../../../../server/provider-product-review/provider-product-fpv-camera-structured-spec-source-action";

type SaveAction = (
  formData: FormData,
) => Promise<SaveProviderProductFpvCameraStructuredSpecSourceActionResult>;

const INITIAL_STATE: SaveProviderProductFpvCameraStructuredSpecSourceActionResult =
  Object.freeze({
    ok: false,
    code: "invalid-input",
    message: "",
    issues: Object.freeze([]),
  });

type FpvCameraStructuredSpecField = Readonly<{
  name:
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
  label: string;
  type: "text" | "number";
  min?: string;
  step?: string;
  placeholder?: string;
  /** Faux uniquement pour les champs sans donnée source fiable connue (voir
   * docs/fpv-camera-import-blocked-missing-specs.md) : laisser vide
   * enregistre explicitement "non communiqué" plutôt qu'une valeur
   * inventée. */
  required?: boolean;
}>;

const FIELDS: readonly FpvCameraStructuredSpecField[] = [
  {
    name: "camera_type",
    label: "Type de caméra",
    type: "text",
    placeholder: "Laisser vide si non communiqué",
    required: false,
  },
  {
    name: "video_system",
    label: "Système vidéo",
    type: "text",
    placeholder: "NTSC, PAL…",
  },
  {
    name: "sensor_type",
    label: "Capteur",
    type: "text",
    placeholder: "Laisser vide si non communiqué",
    required: false,
  },
  { name: "aspect_ratio", label: "Format d’image", type: "text" },
  { name: "video_resolution", label: "Résolution vidéo", type: "text" },
  {
    name: "frame_rate_fps",
    label: "Fréquence d’images (fps)",
    type: "number",
    min: "1",
    step: "1",
    placeholder: "Laisser vide si non communiqué",
    required: false,
  },
  {
    name: "field_of_view_degrees",
    label: "Champ de vision (°)",
    type: "number",
    min: "0.01",
    step: "any",
    placeholder: "Laisser vide si non communiqué",
    required: false,
  },
  {
    name: "min_input_voltage_volts",
    label: "Tension d’alimentation minimale (V)",
    type: "number",
    min: "0.01",
    step: "any",
  },
  {
    name: "max_input_voltage_volts",
    label: "Tension d’alimentation maximale (V)",
    type: "number",
    min: "0.01",
    step: "any",
  },
  {
    name: "camera_format",
    label: "Format de boîtier",
    type: "text",
    placeholder: "Laisser vide si non communiqué",
    required: false,
  },
  {
    name: "camera_width_mm",
    label: "Largeur du boîtier (mm)",
    type: "number",
    min: "0.01",
    step: "any",
    placeholder: "Laisser vide si non communiqué",
    required: false,
  },
  {
    name: "camera_weight_grams",
    label: "Poids de la caméra (g)",
    type: "number",
    min: "0.01",
    step: "any",
    placeholder: "Laisser vide si non communiqué",
    required: false,
  },
];

function fieldDefaultValue(
  field: FpvCameraStructuredSpecField,
  initialDraft: FpvCameraSpecifications | null,
) {
  const value = initialDraft ? initialDraft[field.name] : "";
  return value ?? "";
}

function SubmitButton() {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="min-h-10 rounded-md border border-zinc-950 bg-zinc-950 px-4 py-2 text-sm font-semibold text-white outline-none hover:bg-white hover:text-zinc-950 focus:ring-2 focus:ring-zinc-300 disabled:cursor-not-allowed disabled:border-zinc-300 disabled:bg-zinc-200 disabled:text-zinc-600"
    >
      {pending
        ? "Sauvegarde en cours"
        : "Enregistrer les données techniques"}
    </button>
  );
}

export function ProviderProductFpvCameraStructuredSpecSourceForm({
  action,
  providerProductId,
  initialDraft,
}: Readonly<{
  action: SaveAction;
  providerProductId: string;
  initialDraft: FpvCameraSpecifications | null;
}>) {
  const [state, formAction] = useActionState(
    async (
      _previousState: SaveProviderProductFpvCameraStructuredSpecSourceActionResult,
      formData: FormData,
    ) => action(formData),
    INITIAL_STATE,
  );

  return (
    <form
      action={formAction}
      className="rounded-md border border-zinc-200 bg-white p-5"
    >
      <input type="hidden" name="providerProductId" value={providerProductId} />
      <div className="max-w-3xl">
        <p className="text-sm font-semibold uppercase text-zinc-500">
          Source privée versionnée
        </p>
        <h2 className="mt-2 text-2xl font-bold tracking-normal text-zinc-950">
          Données techniques de référence — caméra FPV
        </h2>
        <p className="mt-2 text-sm leading-6 text-zinc-700">
          Ces valeurs constituent la source technique unique utilisée par le
          catalogue et le configurateur. La publication les reprend sans
          seconde copie éditable.
        </p>
      </div>

      {state.ok ? (
        <div className="mt-4 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm font-semibold text-emerald-950">
          {state.changed
            ? "Source de la caméra FPV sauvegardée."
            : "Aucune modification détectée."}
        </div>
      ) : state.message ? (
        <div className="mt-4 rounded-md border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-950">
          {state.message}
        </div>
      ) : null}

      {!state.ok && state.issues.length > 0 ? (
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-red-900">
          {state.issues.map((issue) => (
            <li key={`${issue.field}-${issue.code}`}>
              {issue.field} : {issue.message}
            </li>
          ))}
        </ul>
      ) : null}

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        {FIELDS.map((field) => (
          <div key={field.name}>
            <label
              htmlFor={`fpv-camera-structured-source-${field.name}`}
              className="text-sm font-semibold text-zinc-800"
            >
              {field.label}
            </label>
            <input
              id={`fpv-camera-structured-source-${field.name}`}
              name={field.name}
              type={field.type}
              min={field.min}
              step={field.step}
              placeholder={field.placeholder}
              defaultValue={fieldDefaultValue(field, initialDraft)}
              required={field.required ?? true}
              className="mt-2 min-h-10 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 outline-none focus:ring-2 focus:ring-zinc-300"
            />
          </div>
        ))}

        <div>
          <label
            htmlFor="fpv-camera-structured-source-low_light_supported"
            className="text-sm font-semibold text-zinc-800"
          >
            Basse lumière
          </label>
          <select
            id="fpv-camera-structured-source-low_light_supported"
            name="low_light_supported"
            defaultValue={
              initialDraft?.low_light_supported === null ||
              initialDraft?.low_light_supported === undefined
                ? ""
                : String(initialDraft.low_light_supported)
            }
            className="mt-2 min-h-10 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 outline-none focus:ring-2 focus:ring-zinc-300"
          >
            <option value="">Non communiqué</option>
            <option value="true">Oui</option>
            <option value="false">Non</option>
          </select>
        </div>
      </div>

      <div className="mt-5">
        <SubmitButton />
      </div>
    </form>
  );
}
