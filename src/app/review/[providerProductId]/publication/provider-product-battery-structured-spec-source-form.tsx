"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import type { BatterySpecifications } from "../../../../features/catalog/battery-specifications";
import type { SaveProviderProductBatteryStructuredSpecSourceActionResult } from "../../../../server/provider-product-review/provider-product-battery-structured-spec-source-action";

type SaveAction = (
  formData: FormData,
) => Promise<SaveProviderProductBatteryStructuredSpecSourceActionResult>;

const INITIAL_STATE: SaveProviderProductBatteryStructuredSpecSourceActionResult =
  Object.freeze({
    ok: false,
    code: "invalid-input",
    message: "",
    issues: Object.freeze([]),
  });

type BatteryStructuredSpecField = Readonly<{
  name:
    | "chemistry"
    | "cell_count"
    | "capacity_mah"
    | "continuous_discharge_c"
    | "burst_discharge_c"
    | "connector_type"
    | "battery_weight_grams";
  label: string;
  type: "text" | "number";
  min?: string;
  step?: string;
  placeholder?: string;
  /** Faux uniquement pour les champs sans donnée source fiable connue
   * (voir docs/battery-import-blocked-missing-specs.md) : laisser vide
   * enregistre explicitement "non communiqué" plutôt qu'une valeur
   * inventée. */
  required?: boolean;
}>;

const FIELDS: readonly BatteryStructuredSpecField[] = [
  {
    name: "chemistry",
    label: "Chimie",
    type: "text",
    placeholder: "LiPo, LiHV…",
  },
  {
    name: "cell_count",
    label: "Nombre de cellules",
    type: "number",
    min: "1",
    step: "1",
  },
  {
    name: "capacity_mah",
    label: "Capacité (mAh)",
    type: "number",
    min: "1",
    step: "1",
  },
  {
    name: "continuous_discharge_c",
    label: "Décharge continue (C)",
    type: "number",
    min: "0.01",
    step: "any",
    placeholder: "Laisser vide si non communiqué",
    required: false,
  },
  {
    name: "burst_discharge_c",
    label: "Décharge en pointe (C)",
    type: "number",
    min: "0.01",
    step: "any",
    placeholder: "Laisser vide si non communiqué",
    required: false,
  },
  {
    name: "connector_type",
    label: "Connecteur principal",
    type: "text",
    placeholder: "XT30, XT60…",
  },
  {
    name: "battery_weight_grams",
    label: "Poids de la batterie (g)",
    type: "number",
    min: "0.01",
    step: "any",
  },
];

function fieldDefaultValue(
  field: BatteryStructuredSpecField,
  initialDraft: BatterySpecifications | null,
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

export function ProviderProductBatteryStructuredSpecSourceForm({
  action,
  providerProductId,
  initialDraft,
}: Readonly<{
  action: SaveAction;
  providerProductId: string;
  initialDraft: BatterySpecifications | null;
}>) {
  const [state, formAction] = useActionState(
    async (
      _previousState: SaveProviderProductBatteryStructuredSpecSourceActionResult,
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
          Données techniques de référence — batterie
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
            ? "Source de la batterie sauvegardée."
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
              htmlFor={`battery-structured-source-${field.name}`}
              className="text-sm font-semibold text-zinc-800"
            >
              {field.label}
            </label>
            <input
              id={`battery-structured-source-${field.name}`}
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
      </div>

      <div className="mt-5">
        <SubmitButton />
      </div>
    </form>
  );
}
