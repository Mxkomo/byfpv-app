"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import type { FrameSpecifications } from "../../../../features/catalog/frame-specifications";
import type { SaveProviderProductFrameStructuredSpecSourceActionResult } from "../../../../server/provider-product-review/provider-product-frame-structured-spec-source-action";

type SaveAction = (
  formData: FormData,
) => Promise<SaveProviderProductFrameStructuredSpecSourceActionResult>;

const INITIAL_STATE: SaveProviderProductFrameStructuredSpecSourceActionResult =
  Object.freeze({
    ok: false,
    code: "invalid-input",
    message: "",
    issues: Object.freeze([]),
  });

type FrameStructuredSpecField = Readonly<{
  name:
    | "wheelbase_mm"
    | "max_prop_size_inches"
    | "motor_mount_patterns_mm"
    | "stack_mount_patterns_mm"
    | "camera_widths_mm"
    | "frame_weight_grams"
    | "frame_format";
  label: string;
  type: "text" | "number";
  min?: string;
  step?: string;
  placeholder?: string;
  help?: string;
}>;

const FIELDS: readonly FrameStructuredSpecField[] = [
  {
    name: "wheelbase_mm",
    label: "Empattement (mm)",
    type: "number",
    min: "0.01",
    step: "any",
  },
  {
    name: "max_prop_size_inches",
    label: "Taille maximale d’hélice (pouces)",
    type: "number",
    min: "0.01",
    step: "any",
  },
  {
    name: "motor_mount_patterns_mm",
    label: "Patterns de montage moteur (mm)",
    type: "text",
    placeholder: "16x16, 19x19",
    help: "Sépare les valeurs par une virgule, un point-virgule ou un retour à la ligne.",
  },
  {
    name: "stack_mount_patterns_mm",
    label: "Patterns de montage stack (mm)",
    type: "text",
    placeholder: "20x20, 30.5x30.5",
    help: "Sépare les valeurs par une virgule, un point-virgule ou un retour à la ligne.",
  },
  {
    name: "camera_widths_mm",
    label: "Largeurs de caméra compatibles (mm)",
    type: "text",
    placeholder: "19, 20",
    help: "Sépare les valeurs numériques par une virgule, un point-virgule ou un retour à la ligne.",
  },
  {
    name: "frame_weight_grams",
    label: "Poids de la frame (g)",
    type: "number",
    min: "0.01",
    step: "any",
  },
  {
    name: "frame_format",
    label: "Format de frame",
    type: "text",
    placeholder: "true-x, deadcat, stretched-x…",
  },
];

function fieldDefaultValue(
  field: FrameStructuredSpecField,
  initialDraft: FrameSpecifications | null,
) {
  if (!initialDraft) {
    return "";
  }

  switch (field.name) {
    case "motor_mount_patterns_mm":
      return initialDraft.motor_mount_patterns_mm.join(", ");
    case "stack_mount_patterns_mm":
      return initialDraft.stack_mount_patterns_mm.join(", ");
    case "camera_widths_mm":
      return initialDraft.camera_widths_mm.join(", ");
    default:
      return initialDraft[field.name];
  }
}

function SubmitButton() {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="min-h-10 rounded-md border border-zinc-950 bg-zinc-950 px-4 py-2 text-sm font-semibold text-white outline-none hover:bg-white hover:text-zinc-950 focus:ring-2 focus:ring-zinc-300 disabled:cursor-not-allowed disabled:border-zinc-300 disabled:bg-zinc-200 disabled:text-zinc-600"
    >
      {pending ? "Sauvegarde en cours" : "Enregistrer les données techniques"}
    </button>
  );
}

export function ProviderProductFrameStructuredSpecSourceForm({
  action,
  providerProductId,
  initialDraft,
}: Readonly<{
  action: SaveAction;
  providerProductId: string;
  initialDraft: FrameSpecifications | null;
}>) {
  const [state, formAction] = useActionState(
    async (
      _previousState: SaveProviderProductFrameStructuredSpecSourceActionResult,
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
          Données techniques de référence — frame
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
            ? "Source de la frame sauvegardée."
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
              htmlFor={`frame-structured-source-${field.name}`}
              className="text-sm font-semibold text-zinc-800"
            >
              {field.label}
            </label>
            <input
              id={`frame-structured-source-${field.name}`}
              name={field.name}
              type={field.type}
              min={field.min}
              step={field.step}
              placeholder={field.placeholder}
              defaultValue={fieldDefaultValue(field, initialDraft)}
              required
              className="mt-2 min-h-10 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 outline-none focus:ring-2 focus:ring-zinc-300"
            />
            {field.help ? (
              <p className="mt-1 text-xs leading-5 text-zinc-500">
                {field.help}
              </p>
            ) : null}
          </div>
        ))}
      </div>

      <div className="mt-5">
        <SubmitButton />
      </div>
    </form>
  );
}
