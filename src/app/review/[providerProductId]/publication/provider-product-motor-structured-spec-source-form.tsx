"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import type { MotorSpecifications } from "../../../../features/catalog/motor-specifications";
import type { SaveProviderProductMotorStructuredSpecSourceActionResult } from "../../../../server/provider-product-review/provider-product-motor-structured-spec-source-action";

type SaveAction = (
  formData: FormData,
) => Promise<SaveProviderProductMotorStructuredSpecSourceActionResult>;

const INITIAL_STATE: SaveProviderProductMotorStructuredSpecSourceActionResult =
  Object.freeze({
    ok: false,
    code: "invalid-input",
    message: "",
    issues: Object.freeze([]),
  });

type MotorStructuredSpecField = Readonly<{
  name:
    | "stator_width_mm"
    | "stator_height_mm"
    | "kv"
    | "mount_pattern_mm"
    | "propeller_mount_type"
    | "shaft_diameter_mm"
    | "motor_weight_grams"
    | "min_battery_cells"
    | "max_battery_cells";
  label: string;
  type: "text" | "number";
  min?: string;
  step?: string;
}>;

const FIELDS: readonly MotorStructuredSpecField[] = [
  {
    name: "stator_width_mm",
    label: "Largeur du stator (mm)",
    type: "number",
    min: "0.01",
    step: "any",
  },
  {
    name: "stator_height_mm",
    label: "Hauteur du stator (mm)",
    type: "number",
    min: "0.01",
    step: "any",
  },
  {
    name: "kv",
    label: "KV",
    type: "number",
    min: "1",
    step: "1",
  },
  {
    name: "mount_pattern_mm",
    label: "Entraxe de montage moteur",
    type: "text",
  },
  {
    name: "propeller_mount_type",
    label: "Type de montage hélice",
    type: "text",
  },
  {
    name: "shaft_diameter_mm",
    label: "Diamètre de l’axe (mm)",
    type: "number",
    min: "0.01",
    step: "any",
  },
  {
    name: "motor_weight_grams",
    label: "Poids du moteur (g)",
    type: "number",
    min: "0.01",
    step: "any",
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
];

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

export function ProviderProductMotorStructuredSpecSourceForm({
  action,
  providerProductId,
  initialDraft,
}: Readonly<{
  action: SaveAction;
  providerProductId: string;
  initialDraft: Partial<MotorSpecifications> | null;
}>) {
  const [state, formAction] = useActionState(
    async (
      _previousState: SaveProviderProductMotorStructuredSpecSourceActionResult,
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
          Données techniques de référence — moteur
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
            ? "Source du moteur sauvegardée."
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
              htmlFor={`motor-structured-source-${field.name}`}
              className="text-sm font-semibold text-zinc-800"
            >
              {field.label}
            </label>
            <input
              id={`motor-structured-source-${field.name}`}
              name={field.name}
              type={field.type}
              min={field.min}
              step={field.step}
              defaultValue={initialDraft?.[field.name] ?? ""}
              required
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
