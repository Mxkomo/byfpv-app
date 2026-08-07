"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import type { FlightControllerSpecifications } from "../../../../features/catalog/flight-controller-specifications";
import type { SaveProviderProductFlightControllerStructuredSpecSourceActionResult } from "../../../../server/provider-product-review/provider-product-flight-controller-structured-spec-source-action";

type SaveAction = (
  formData: FormData,
) => Promise<SaveProviderProductFlightControllerStructuredSpecSourceActionResult>;

const INITIAL_STATE: SaveProviderProductFlightControllerStructuredSpecSourceActionResult =
  Object.freeze({
    ok: false,
    code: "invalid-input",
    message: "",
    issues: Object.freeze([]),
  });

type ScalarField = Readonly<{
  name:
    | "controller_type"
    | "mcu"
    | "gyro"
    | "uart_count"
    | "motor_output_count"
    | "min_battery_cells"
    | "max_battery_cells"
    | "mount_pattern_mm"
    | "firmware"
    | "blackbox_storage_mb"
    | "fc_weight_grams";
  label: string;
  type: "text" | "number";
  min?: string;
  step?: string;
  placeholder?: string;
  required?: boolean;
}>;

const SCALAR_FIELDS: readonly ScalarField[] = [
  {
    name: "controller_type",
    label: "Type de contrôleur",
    type: "text",
  },
  { name: "mcu", label: "MCU / processeur", type: "text" },
  { name: "gyro", label: "Gyroscope", type: "text" },
  {
    name: "uart_count",
    label: "Nombre d’UART",
    type: "number",
    min: "1",
    step: "1",
    placeholder: "Laisser vide si non communiqué",
    required: false,
  },
  {
    name: "motor_output_count",
    label: "Nombre de sorties moteur",
    type: "number",
    min: "1",
    step: "1",
  },
  {
    name: "min_battery_cells",
    label: "Cellules batterie minimales (S)",
    type: "number",
    min: "1",
    step: "1",
  },
  {
    name: "max_battery_cells",
    label: "Cellules batterie maximales (S)",
    type: "number",
    min: "1",
    step: "1",
  },
  {
    name: "mount_pattern_mm",
    label: "Entraxe de montage",
    type: "text",
  },
  { name: "firmware", label: "Firmware", type: "text" },
  {
    name: "blackbox_storage_mb",
    label: "Stockage Blackbox (Mo)",
    type: "number",
    min: "1",
    step: "1",
    placeholder: "Laisser vide si non communiqué (ex. slot microSD amovible)",
    required: false,
  },
  {
    name: "fc_weight_grams",
    label: "Poids du contrôleur (g)",
    type: "number",
    min: "0.01",
    step: "any",
  },
];

const BOOLEAN_FIELDS = [
  { name: "has_osd", label: "OSD intégré" },
  { name: "has_barometer", label: "Baromètre intégré" },
] as const;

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

export function ProviderProductFlightControllerStructuredSpecSourceForm({
  action,
  providerProductId,
  initialDraft,
}: Readonly<{
  action: SaveAction;
  providerProductId: string;
  initialDraft: FlightControllerSpecifications | null;
}>) {
  const [state, formAction] = useActionState(
    async (
      _previousState: SaveProviderProductFlightControllerStructuredSpecSourceActionResult,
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
          Données techniques de référence — contrôleur de vol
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
            ? "Source du contrôleur de vol sauvegardée."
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
        {SCALAR_FIELDS.map((field) => (
          <div key={field.name}>
            <label
              htmlFor={`flight-controller-structured-source-${field.name}`}
              className="text-sm font-semibold text-zinc-800"
            >
              {field.label}
            </label>
            <input
              id={`flight-controller-structured-source-${field.name}`}
              name={field.name}
              type={field.type}
              min={field.min}
              step={field.step}
              placeholder={field.placeholder}
              defaultValue={initialDraft?.[field.name] ?? ""}
              required={field.required ?? true}
              className="mt-2 min-h-10 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 outline-none focus:ring-2 focus:ring-zinc-300"
            />
          </div>
        ))}

        {BOOLEAN_FIELDS.map((field) => (
          <div key={field.name}>
            <label
              htmlFor={`flight-controller-structured-source-${field.name}`}
              className="text-sm font-semibold text-zinc-800"
            >
              {field.label}
            </label>
            <select
              id={`flight-controller-structured-source-${field.name}`}
              name={field.name}
              defaultValue={
                initialDraft === null ? "" : String(initialDraft[field.name])
              }
              required
              className="mt-2 min-h-10 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 outline-none focus:ring-2 focus:ring-zinc-300"
            >
              <option value="" disabled>
                Sélectionner
              </option>
              <option value="true">Oui</option>
              <option value="false">Non</option>
            </select>
          </div>
        ))}
      </div>

      <div className="mt-5">
        <SubmitButton />
      </div>
    </form>
  );
}
